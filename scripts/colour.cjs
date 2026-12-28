const {convert}=require('@asamuzakjp/css-color');
const {screenStyles,ReviewError}=require('./theme-css.cjs');

// Only emit validated sRGB hex into generated HTML. Keep alpha for swatches and canvas.
function hex(value) {
  if (!value || value.length>2048 || /\bcurrentcolor\b/i.test(value)) return;
  if (/^#(?:[a-f\d]{3,4})$/i.test(value)) value=value.replace(/[a-f\d]/gi,d=>d+d);
  if (!/^#(?:[a-f\d]{6}|[a-f\d]{8})$/i.test(value)) {
    if (value.startsWith('#') || (value.match(/\(/g)||[]).length>32) return;
    try { value=convert.colorToHex(value,{alpha:true}); }
    catch { return; }
  }
  if (/^#[a-f\d]{6}([a-f\d]{2})?$/i.test(value))
    return (value.length===9 && /ff$/i.test(value) ? value.slice(0,7) : value).toLowerCase();
}

function palette(css,id) {
  const source=screenStyles(css.replace(/\/\*[\s\S]*?\*\//g,''));
  const vars=new Map([...source.matchAll(/(--[\w-]+)\s*:\s*([^;}]+)/g)]
    .map(m=>[m[1],m[2].replace(/!\s*important\s*$/i,'').trim()]));
  const cache=new Map();
  function colour(key, fallback) {
    const name=key.startsWith('--') ? key : '--sn-stylekit-'+(key.startsWith('accessory-') ? key : key+'-color');
    if (!cache.has(name)) {
      let value=vars.get(name), detail='';
      // Resolve inside-out, including channel variables and nested fallbacks.
      // Bound both work and expansion for cyclic or repeated aliases.
      for (let n=0; n<48 && value && value.length<=2048; n++) {
        const ref=/var\(\s*(--[\w-]+)\s*(?:,\s*((?:[^()]|\([^()]*\))*))?\)/i.exec(value);
        if (!ref) break;
        const replacement=vars.get(ref[1]) ?? ref[2];
        if (replacement===undefined) { detail='Missing variable `'+ref[1].slice(0,80)+'`.'; value=''; break; }
        value=value.replace(ref[0],()=>replacement).trim();
      }
      if (/var\(/i.test(value)) { detail='Check for circular or deeply nested variables.'; value=''; }
      const result=hex(value);
      if (!result && fallback===undefined) {
        if (!detail && value && /^[\w#(),.% +\/-]{1,90}$/.test(value)) detail='Unrecognised value `'+value+'`.';
        throw new ReviewError('Cannot generate the preview for `'+id+'`. Check `'+name+'`. '+
          (detail || 'The colour could not be resolved.')+' Use a fixed CSS colour or a variable that resolves to one.');
      }
      cache.set(name,result);
    }
    return cache.get(name) ?? fallback;
  }
  const fg = colour('foreground'), bg = colour('background');
  // Use only resolved hex values from the reviewed stylesheet for swatches.
  const side=colour('--navigation-column-background-color',colour('secondary-background',bg));
  const swatches = [];
  for (const [label,key] of [['Background','background'],['Sidebar','secondary-background'],
      ['Border','border'],['Text','foreground'],['Accent','info'],['Tag tint','accessory-tint-color-4'],
      ['Warning','warning'],['Success','success'],['Selected','contrast-background'],
      ['Editor','editor-background'],['Danger','danger'],['Subtle','neutral']]) {
    const value = (label==='Sidebar' ? side : colour(key, '')).toUpperCase();
    if (value && !swatches.some(s => s.value === value)) swatches.push({label,value});
    if (swatches.length === 6) break;
  }
  return {bg, fg, swatches, side, navText:colour('--navigation-item-text-color',fg),
    navSelected:colour('--navigation-item-selected-background-color',colour('contrast-background',bg)),
    accent:colour('info',fg),
    line:colour('border',fg.slice(0,7)+'33'), selected:colour('contrast-background',bg),
    editor:colour('editor-background',bg), ink:colour('editor-foreground',fg)};
}

module.exports={palette};
