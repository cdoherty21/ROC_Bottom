"""ROC Bottom: write a styled QGIS project for an export folder (run with QGIS's Python).

    python-qgis.bat tools/qgis_project.py <export folder> "<label>" <project name>

Layers (bottom to top): aerial mosaic, hillshade, planning-area towns (white), centres
(dark yellow, as on the GTC reference map), water, vegetation, roads, buildings coloured by
measured height, trees, chunk grid.  Uses only long-standing PyQGIS APIs (QGIS 3.22+).
"""
import os
import sys

from qgis.core import (QgsApplication, QgsCategorizedSymbolRenderer, QgsCoordinateReferenceSystem, QgsFillSymbol,
                       QgsGraduatedSymbolRenderer, QgsLineSymbol, QgsMarkerSymbol, QgsPalLayerSettings, QgsProject,
                       QgsRasterLayer, QgsRendererCategory, QgsSingleSymbolRenderer, QgsRendererRange, QgsTextBufferSettings, QgsTextFormat,
                       QgsVectorLayer, QgsVectorLayerSimpleLabeling)
from qgis.PyQt.QtGui import QColor, QFont


def labels(layer, field, size=10, italic=False, color='#1d1d1d'):
    s = QgsPalLayerSettings()
    s.fieldName = field
    fmt = QgsTextFormat()
    font = QFont('Sans Serif', size)
    font.setBold(True)
    font.setItalic(italic)
    fmt.setFont(font)
    fmt.setSize(size)
    fmt.setColor(QColor(color))
    buf = QgsTextBufferSettings()
    buf.setEnabled(True)
    buf.setSize(1.0)
    buf.setColor(QColor('white'))
    fmt.setBuffer(buf)
    s.setFormat(fmt)
    layer.setLabeling(QgsVectorLayerSimpleLabeling(s))
    layer.setLabelsEnabled(True)


def main():
    folder, label, name = sys.argv[1], sys.argv[2], sys.argv[3]
    app = QgsApplication([], False)
    app.initQgis()
    project = QgsProject.instance()
    project.setCrs(QgsCoordinateReferenceSystem('EPSG:32618'))
    project.setTitle(f'ROC Bottom - {label}')
    gpkg = os.path.join(folder, 'gis', 'world.gpkg')
    added = []

    def raster(path, title, opacity=1.0):
        if os.path.isfile(path):
            r = QgsRasterLayer(path, title)
            if r.isValid():
                r.renderer().setOpacity(opacity)
                project.addMapLayer(r)
                added.append(title)

    def vector(layer_name, title):
        v = QgsVectorLayer(f'{gpkg}|layername={layer_name}', title, 'ogr')
        if not v.isValid():
            return None
        project.addMapLayer(v)
        added.append(title)
        return v

    raster(os.path.join(folder, 'textures', 'ortho.tif'), 'Aerial photos (NYS, local reference)')
    raster(os.path.join(folder, 'terrain', 'hillshade.tif'), 'Terrain hillshade (USGS LiDAR)', 0.35)
    towns = vector('planning_towns', 'Towns')
    if towns:
        towns.setRenderer(QgsSingleSymbolRenderer(QgsFillSymbol.createSimple({'color': '0,0,0,0', 'outline_color': '#5f666b', 'outline_width': '0.5', 'outline_style': 'dash'})))
        labels(towns, 'label', 10)
    centres = vector('planning_centers', 'Cities and villages')
    if centres:
        centres.setRenderer(QgsSingleSymbolRenderer(QgsFillSymbol.createSimple({'color': '241,192,101,35', 'outline_color': '#c08a1e', 'outline_width': '1.2'})))
        labels(centres, 'label', 9, italic=True, color='#4b3409')
    water = vector('water', 'Water') or vector('planning_water', 'Lakes')
    if water:
        water.setRenderer(QgsSingleSymbolRenderer(QgsFillSymbol.createSimple({'color': '#75d3f2', 'outline_style': 'no'})))
    veg = vector('vegetation', 'Vegetation')
    if veg:
        veg.setRenderer(QgsSingleSymbolRenderer(QgsFillSymbol.createSimple({'color': '110,155,117,120', 'outline_style': 'no'})))
    roads = vector('roads', 'Roads')
    if roads:
        cats = []
        for value, width, color in (('motorway', 1.6, '#d9893b'), ('trunk', 1.4, '#e3a04a'), ('primary', 1.2, '#f0c060'), ('secondary', 1.0, '#f5d58a'),
                                    ('tertiary', 0.8, '#ffffff'), ('residential', 0.6, '#ffffff'), ('footway', 0.25, '#a09a8e')):
            cats.append(QgsRendererCategory(value, QgsLineSymbol.createSimple({'line_color': color, 'line_width': str(width)}), value))
        cats.append(QgsRendererCategory('', QgsLineSymbol.createSimple({'line_color': '#d8d2c4', 'line_width': '0.4'}), 'other'))
        roads.setRenderer(QgsCategorizedSymbolRenderer('class', cats))
    buildings = vector('buildings', 'Buildings (height)')
    if buildings:
        ranges = []
        for lo, hi, color in ((0, 8, '#d9d4c7'), (8, 15, '#c7b79a'), (15, 30, '#b08d63'), (30, 60, '#8f5f3a'), (60, 1000, '#5c3a24')):
            ranges.append(QgsRendererRange(lo, hi, QgsFillSymbol.createSimple({'color': color, 'outline_color': '#3b3b3b', 'outline_width': '0.1'}), f'{lo}-{hi} m'))
        buildings.setRenderer(QgsGraduatedSymbolRenderer('height_m', ranges))
        buildings.setOpacity(0.8)  # let the aerial photo show through
    trees = vector('trees', 'Trees (LiDAR)')
    if trees:
        trees.setRenderer(QgsSingleSymbolRenderer(QgsMarkerSymbol.createSimple({'name': 'circle', 'color': '60,110,50,170', 'size': '1.2', 'outline_style': 'no'})))
    grid = vector('chunks', 'Chunk grid (256 m)')
    if grid:
        grid.setRenderer(QgsSingleSymbolRenderer(QgsFillSymbol.createSimple({'color': '0,0,0,0', 'outline_color': '214,51,43,120', 'outline_width': '0.2'})))
        grid.setScaleBasedVisibility(True)
        grid.setMaximumScale(1)
        grid.setMinimumScale(25000)
    # Order: rasters at the bottom, labels on top.
    root = project.layerTreeRoot()
    for title in ('Water', 'Lakes', 'Vegetation', 'Roads', 'Buildings (height)', 'Trees (LiDAR)', 'Cities and villages', 'Towns', 'Chunk grid (256 m)'):  # inserted at the top in turn
        for lyr in project.mapLayersByName(title):
            node = root.findLayer(lyr.id())
            if node:
                clone = node.clone()
                root.insertChildNode(0, clone)
                node.parent().removeChildNode(node)
    out = os.path.join(folder, 'qgis', name + '.qgz')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    if not project.write(out):
        raise SystemExit('Could not write ' + out)
    print('ROC_QGIS ' + out + ' layers=' + ','.join(added))
    app.exitQgis()


if __name__ == '__main__':
    main()
