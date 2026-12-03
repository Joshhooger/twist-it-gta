"""Replace only existing console save icons, retaining all other member bytes."""
import struct,zlib

def png_format(data):
    if data[:8]!=b'\x89PNG\r\n\x1a\n' or len(data)<33:raise ValueError('Save icon is not a valid PNG')
    width,height,depth,colour=struct.unpack('>IIBB',data[16:26])
    return width,height,depth,colour

def replace_icons(files,replacement):
    expected=(688,388,8,2)
    if png_format(replacement)!=expected:raise ValueError('Twist It icon must be a 688x388 RGB PNG')
    result=[];changed=0;icons=0
    for name,data in files:
        if name.endswith('/sce_sys/icon0.png'):
            if png_format(data)!=expected:raise ValueError('Existing save icon uses an unsupported format; original retained')
            icons+=1;changed+=data!=replacement;data=replacement
        result.append((name,data))
    return result,{'icons':icons,'changed':changed}
