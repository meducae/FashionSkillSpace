type Triple=[number,number,number];
export function srgbToLab(rgb:Triple):Triple {
  const [r,g,b]=rgb.map(v=>{ const s=v/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4; });
  const f=(t:number)=>t>(6/29)**3?Math.cbrt(t):t/(3*(6/29)**2)+4/29;
  const x=f((r*.4124564+g*.3575761+b*.1804375)/.95047),y=f(r*.2126729+g*.7151522+b*.072175),z=f((r*.0193339+g*.119192+b*.9503041)/1.08883);
  return [116*y-16,500*(x-y),200*(y-z)];
}
/** CIEDE2000, unit weighting, D65. Angles below use degrees. */
export function deltaE00([l1,a1,b1]:Triple,[l2,a2,b2]:Triple) {
  const rad=Math.PI/180,cos=(a:number)=>Math.cos(rad*a),sin=(a:number)=>Math.sin(rad*a);
  const cbar=(Math.hypot(a1,b1)+Math.hypot(a2,b2))/2;
  const adjust=1+.5*(1-Math.sqrt(cbar**7/(cbar**7+25**7)));
  const x=a1*adjust,y=a2*adjust,c1=Math.hypot(x,b1),c2=Math.hypot(y,b2);
  const hue=(a:number,b:number)=>(Math.atan2(b,a)/rad+360)%360;
  const h1=hue(x,b1),h2=hue(y,b2),diff=h2-h1,zero=c1*c2===0;
  const dh=zero?0:Math.abs(diff)<=180?diff:diff>180?diff-360:diff+360;
  const h=zero?h1+h2:Math.abs(diff)<=180?(h1+h2)/2:(h1+h2+(h1+h2<360?360:-360))/2;
  const l=(l1+l2)/2,c=(c1+c2)/2;
  const t=1-.17*cos(h-30)+.24*cos(2*h)+.32*cos(3*h+6)-.20*cos(4*h-63);
  const dl=(l2-l1)/(1+.015*(l-50)**2/Math.sqrt(20+(l-50)**2));
  const dc=(c2-c1)/(1+.045*c),dH=2*Math.sqrt(c1*c2)*sin(dh/2)/(1+.015*c*t);
  const rt=-2*Math.sqrt(c**7/(c**7+25**7))*sin(60*Math.exp(-(((h-275)/25)**2)));
  return Math.sqrt(dl**2+dc**2+dH**2+rt*dc*dH);
}
