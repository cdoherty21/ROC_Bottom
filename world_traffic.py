"""Optional Eclipse SUMO bridge. Local, offline, development-only network export."""
import math
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET

import downloader
import world_gps
import world_store

UPSTREAM = 'https://github.com/eclipse-sumo/sumo'
# Approximate free-flow speeds in m/s, not measured or legal speed limits.
SPEED = {'motorway': 27, 'trunk': 22, 'primary': 15, 'secondary': 13,
         'tertiary': 11, 'living_street': 5, 'service': 5}


def network_xml(features, chunks, size):
    """Use the same directed road graph as GPS; never fetch or expand the map."""
    cells = {tuple(map(int, c.split(':')[1:])) for c in chunks}
    def covered(p):
        return (math.floor(p[0] / size), math.floor(p[1] / size)) in cells
    graph = world_gps.RoadGraph(features, covered)
    nodes, edges = ET.Element('nodes'), ET.Element('edges')
    for i, (x, y) in enumerate(graph.nodes):
        ET.SubElement(nodes, 'node', id=f'n{i}', x=f'{x:.3f}', y=f'{y:.3f}')
    for i, (u, v, length, forward, reverse, name, kind) in enumerate(graph.edges):
        speed = SPEED.get(kind, 11)
        for allowed, a, b, suffix in ((forward, u, v, 'f'), (reverse, v, u, 'r')):
            if allowed:
                ET.SubElement(edges, 'edge', {'id': f'e{i}{suffix}', 'from': f'n{a}',
                              'to': f'n{b}', 'numLanes': '1', 'speed': str(speed),
                              'name': name})
    return nodes, edges


def executable():
    configured = os.environ.get('ROC_SUMO_NETCONVERT')
    if configured:
        return shutil.which(configured)
    home = os.environ.get('SUMO_HOME')
    if home:
        found = shutil.which(str(Path(home) / 'bin' / 'netconvert'))
        if found:
            return found
    return shutil.which('netconvert')


def export(pkg, folder, progress=lambda *args: None):
    """Always write portable SUMO inputs; compile them only if netconvert exists."""
    progress('exporting SUMO traffic network', 0)
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    nodes, edges = network_xml((f for f in pkg['features'].values() if f.get('kind') == 'road'),
                               pkg['chunks'], pkg['size'])
    node_data = ET.tostring(nodes, encoding='utf-8', xml_declaration=True)
    edge_data = ET.tostring(edges, encoding='utf-8', xml_declaration=True)
    world_store.ensure_space(len(node_data) + len(edge_data))
    downloader.atomic_write(folder / 'roc.nod.xml', node_data)
    downloader.atomic_write(folder / 'roc.edg.xml', edge_data)
    output = folder / 'roc.net.xml'
    # A prior export must not masquerade as the newly generated network.
    output.unlink(missing_ok=True)
    result = {'status': 'inputs_ready', 'upstream': UPSTREAM,
              'snapshot': pkg['snapshot'], 'nodes': len(nodes), 'directed_edges': len(edges),
              'inputs': ['traffic/roc.nod.xml', 'traffic/roc.edg.xml'],
              'coordinate_system': 'ROC local metres, +x east, +y north',
              'provenance': 'OpenStreetMap contributors; ODbL 1.0',
              'limitations': 'One lane per direction, estimated speeds; no verified traffic counts, turn restrictions, signal timing or grade separation. Not live gameplay.'}
    cmd = executable()
    if not len(edges):
        result['reason'] = 'No routable roads in the selected chunks.'
    elif not cmd:
        result['reason'] = 'Optional SUMO netconvert not installed; XML inputs are ready.'
    else:
        try:
            with tempfile.TemporaryDirectory(prefix='roc-sumo-', dir=folder) as temp:
                path = Path(temp) / 'network.net.xml'
                version = subprocess.run([cmd, '--version'], capture_output=True, text=True,
                                         errors='replace', timeout=15, check=True)
                subprocess.run([cmd, '--node-files', str((folder / 'roc.nod.xml').resolve()),
                                '--edge-files', str((folder / 'roc.edg.xml').resolve()),
                                '--offset.disable-normalization', 'true', '--output-file', str(path.resolve())],
                               capture_output=True, text=True, errors='replace', timeout=120, check=True)
                if ET.parse(path).getroot().tag != 'net':
                    raise ValueError('netconvert did not produce a SUMO network.')
                os.replace(path, output)
                result.update(status='ok', network='traffic/roc.net.xml',
                              version=version.stdout.splitlines()[0] if version.stdout else 'unknown')
        except (OSError, subprocess.SubprocessError, ValueError, ET.ParseError) as exc:
            result.update(status='inputs_ready', reason='netconvert failed; raw inputs retained.',
                          error=(getattr(exc, 'stderr', None) or str(exc))[-500:])
    return result
