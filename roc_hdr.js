// Minimal Radiance RGBE decoder for the local Poly Haven 1K lighting environment.
// Supports the standard Y-down / X-right scanline orientation and modern RLE.
export function decodeHDR(buffer) {
  const bytes=new Uint8Array(buffer); let cursor=0;
  function line(){
    const start=cursor;while(cursor<bytes.length&&bytes[cursor]!==10)cursor++;
    if(cursor>=bytes.length)throw Error('Incomplete HDR header');
    const str=new TextDecoder().decode(bytes.subarray(start,cursor));cursor++;return str.trim();
  }
  const signature=line();if(!signature.startsWith('#?'))throw Error('Invalid HDR file');
  let format=false;
  for(let row=line();row;row=line())if(row==='FORMAT=32-bit_rle_rgbe')format=true;
  const match=line().match(/^-Y\s+(\d+)\s+\+X\s+(\d+)$/);
  if(!format||!match)throw Error('Unsupported HDR orientation or format');
  const height=Number(match[1]),width=Number(match[2]);
  if(width<1||height<1||width*height>4*1024*1024)throw Error('HDR dimensions out of bounds');
  const rgba=new Float32Array(width*height*4),scan=new Uint8Array(width*4);
  function get(){if(cursor>=bytes.length)throw Error('Truncated HDR');return bytes[cursor++];}
  for(let y=0;y<height;y++){
    const first=get(),second=get(),hi=get(),lo=get();
    if(first===2&&second===2&&(hi*256+lo)===width&&width>=8&&width<=32767){
      for(let ch=0;ch<4;ch++){
        let x=0;
        while(x<width){
          const code=get();if(code===0)throw Error('Invalid HDR run');
          const n=code>128?code-128:code;if(x+n>width)throw Error('Invalid HDR scanline');
          if(code>128){const value=get();for(let i=0;i<n;i++)scan[(x+i)*4+ch]=value;}
          else for(let i=0;i<n;i++)scan[(x+i)*4+ch]=get();
          x+=n;
        }
      }
    }else{
      scan.set([first,second,hi,lo]);for(let i=4;i<scan.length;i++)scan[i]=get();
    }
    for(let x=0;x<width;x++){
      const i=x*4,j=((height-1-y)*width+x)*4,e=scan[i+3],scale=e?Math.pow(2,e-136):0;
      rgba[j]=scan[i]*scale;rgba[j+1]=scan[i+1]*scale;rgba[j+2]=scan[i+2]*scale;rgba[j+3]=1;
    }
  }
  return {width,height,rgba};
}
