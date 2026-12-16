// DWG database -> SVG renderer (prototype)
const ACI = {1:'#ff0000',2:'#ffff00',3:'#00ff00',4:'#00ffff',5:'#0000ff',6:'#ff00ff',7:'#000000',8:'#808080',9:'#c0c0c0',
10:'#ff0000',11:'#ff7f7f',12:'#cc0000',20:'#ff3f00',30:'#ff7f00',40:'#ffbf00',50:'#ffff00',60:'#bfff00',70:'#7fff00',
80:'#3fff00',90:'#00ff00',100:'#00ff3f',110:'#00ff7f',120:'#00ffbf',130:'#00ffff',140:'#00bfff',150:'#007fff',
160:'#003fff',170:'#0000ff',180:'#3f00ff',190:'#7f00ff',200:'#bf00ff',210:'#ff00ff',220:'#ff00bf',230:'#ff007f',240:'#ff003f',
250:'#333333',251:'#505050',252:'#696969',253:'#828282',254:'#bebebe',255:'#ffffff'};
const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const f = n => Math.round(n*1000)/1000;

export function renderSvg(db, opts={}) {
  const mono = !!opts.mono;
  const layers = {};
  for (const l of db.tables?.LAYER?.entries||[]) layers[l.name]=l;
  const blocks = {};
  for (const b of db.tables?.BLOCK_RECORD?.entries||[]) blocks[b.name]=b;
  const skipped = {};
  const parts = [];
  let bounds = {minX:Infinity,minY:Infinity,maxX:-Infinity,maxY:-Infinity};
  const grow=(x,y)=>{ if(isFinite(x)&&isFinite(y)){bounds.minX=Math.min(bounds.minX,x);bounds.minY=Math.min(bounds.minY,y);bounds.maxX=Math.max(bounds.maxX,x);bounds.maxY=Math.max(bounds.maxY,y);} };

  function colorOf(e, ctx){
    if (mono) return '#000000';
    let idx = e.colorIndex;
    if (idx===0) idx = ctx?.colorIndex;           // ByBlock
    if (idx===256 || idx==null) idx = layers[e.layer]?.colorIndex; // ByLayer
    if (e.color?.rgb) { const r=e.color.rgb; return '#'+r.toString(16).padStart(6,'0'); }
    return ACI[idx] || '#000000';
  }
  // transform: {a,b,c,d,e,f}  x' = a*x + c*y + e ; y' = b*x + d*y + f
  const ID={a:1,b:0,c:0,d:1,e:0,f:0};
  const apply=(t,p)=>({x:t.a*p.x+t.c*p.y+t.e, y:t.b*p.x+t.d*p.y+t.f});
  const compose=(t,u)=>({a:t.a*u.a+t.c*u.b, b:t.b*u.a+t.d*u.b, c:t.a*u.c+t.c*u.d, d:t.b*u.c+t.d*u.d, e:t.a*u.e+t.c*u.f+t.e, f:t.b*u.e+t.d*u.f+t.f});
  const scaleOf=t=>Math.sqrt(Math.abs(t.a*t.d-t.b*t.c))||1;

  function pathFromPoints(pts, close){
    if(!pts.length) return '';
    return 'M'+pts.map(p=>f(p.x)+' '+f(-p.y)).join(' L')+(close?' Z':'');
  }
  function arcPoints(center,r,a0,a1,seg=64){
    let sweep=a1-a0; while(sweep<=0)sweep+=Math.PI*2;
    const pts=[]; const n=Math.max(8,Math.ceil(seg*sweep/(Math.PI*2)));
    for(let i=0;i<=n;i++){const a=a0+sweep*i/n;pts.push({x:center.x+r*Math.cos(a),y:center.y+r*Math.sin(a)});}
    return pts;
  }
  function bulgePoints(p1,p2,bulge){
    // returns intermediate points along arc from p1 to p2
    const dx=p2.x-p1.x, dy=p2.y-p1.y, chord=Math.hypot(dx,dy);
    if(!chord||!bulge) return [];
    const sagitta=Math.abs(bulge)*chord/2;
    const r=(chord*chord/4+sagitta*sagitta)/(2*sagitta);
    const mx=(p1.x+p2.x)/2, my=(p1.y+p2.y)/2;
    const distC=r-sagitta;
    const ux=-dy/chord, uy=dx/chord;
    const sign=bulge>0?1:-1; // bulge>0: arc CCW from p1 to p2, center to left of travel? center opposite bulge side
    const cx=mx-ux*distC*sign, cy=my-uy*distC*sign;
    let a0=Math.atan2(p1.y-cy,p1.x-cx), a1=Math.atan2(p2.y-cy,p2.x-cx);
    let sweep=a1-a0;
    if(sign>0){ while(sweep<=0)sweep+=Math.PI*2; } else { while(sweep>=0)sweep-=Math.PI*2; }
    const pts=[]; const n=Math.max(4,Math.ceil(Math.abs(sweep)/0.15));
    for(let i=1;i<n;i++){const a=a0+sweep*i/n;pts.push({x:cx+r*Math.cos(a),y:cy+r*Math.sin(a)});}
    return pts;
  }
  function cleanMText(s){
    return String(s||'')
      .replace(/\\P/g,'\n').replace(/\\~/g,' ')
      .replace(/\\[A-Za-z][^;\\]*;/g,'')
      .replace(/[{}]/g,'')
      .replace(/%%[a-zA-Z]/g,'')
      .replace(/\\U\+([0-9A-Fa-f]{4})/g,(m,h)=>String.fromCharCode(parseInt(h,16)));
  }
  function emitText(text, pos, height, rotation, color, anchor='start', t=ID){
    const p=apply(t,pos); grow(p.x,p.y);
    const h=Math.max(height*scaleOf(t), 0.001);
    const lines=String(text).split('\n');
    lines.forEach((line,i)=>{
      if(!line.trim()) return;
      parts.push(`<text x="${f(p.x)}" y="${f(-(p.y - i*h*1.2))}" font-size="${f(h)}" fill="${color}" text-anchor="${anchor}" font-family="sans-serif" transform="rotate(${f(-(rotation||0)*180/Math.PI)} ${f(p.x)} ${f(-p.y)})">${esc(line)}</text>`);
    });
  }
  function emitPath(pts, close, color, t, fill=false, widthScale=1){
    const tp=pts.map(p=>apply(t,p));
    tp.forEach(p=>grow(p.x,p.y));
    const w=(opts.lineWidth||1)*widthScale;
    parts.push(`<path d="${pathFromPoints(tp,close)}" fill="${fill?color:'none'}" stroke="${color}" stroke-width="__LW__" stroke-linejoin="round"/>`);
  }

  function renderEntities(entities, t, ctx, depth){
    if(depth>8) return;
    for(const e of entities||[]){
      if(e.isVisible===false) continue;
      const layer=layers[e.layer];
      if(layer && (layer.isOff||layer.isFrozen||layer.flags&1)) continue;
      const color=colorOf(e,ctx);
      try{ renderEntity(e,t,ctx,color,depth); }
      catch(err){ skipped[e.type]=(skipped[e.type]||0)+1; }
    }
  }
  function renderEntity(e,t,ctx,color,depth){
    switch(e.type){
      case 'LINE': emitPath([e.startPoint,e.endPoint],false,color,t); break;
      case 'LWPOLYLINE': case 'POLYLINE2D': case 'POLYLINE3D': {
        const vs=e.vertices||[]; const pts=[];
        const closed=!!(e.flag&1)||!!(e.flag&512);
        vs.forEach((v,i)=>{
          pts.push({x:v.x,y:v.y});
          const next=vs[i+1]||(closed?vs[0]:null);
          if(next&&v.bulge) pts.push(...bulgePoints(v,next,v.bulge));
        });
        emitPath(pts,closed,color,t); break; }
      case 'CIRCLE': emitPath(arcPoints(e.center,e.radius,0,Math.PI*2),true,color,t); break;
      case 'ARC': emitPath(arcPoints(e.center,e.radius,e.startAngle,e.endAngle),false,color,t); break;
      case 'ELLIPSE': {
        const maj=e.majorAxisEndPoint, a=Math.hypot(maj.x,maj.y), b=a*(e.axisRatio||1);
        const rot=Math.atan2(maj.y,maj.x); const pts=[];
        let a0=e.startAngle||0, a1=e.endAngle??Math.PI*2; let sweep=a1-a0; while(sweep<=0)sweep+=Math.PI*2;
        for(let i=0;i<=72;i++){const th=a0+sweep*i/72;const lx=a*Math.cos(th),ly=b*Math.sin(th);
          pts.push({x:e.center.x+lx*Math.cos(rot)-ly*Math.sin(rot), y:e.center.y+lx*Math.sin(rot)+ly*Math.cos(rot)});}
        emitPath(pts,sweep>=Math.PI*2-0.01,color,t); break; }
      case 'SPLINE': {
        const pts=(e.fitPoints?.length?e.fitPoints:e.controlPoints)||[];
        if(pts.length>1) emitPath(pts.map(p=>({x:p.x,y:p.y})),!!(e.flag&1),color,t);
        else skipped.SPLINE=(skipped.SPLINE||0)+1;
        break; }
      case 'POINT': { const p=apply(t,e.position); grow(p.x,p.y);
        parts.push(`<circle cx="${f(p.x)}" cy="${f(-p.y)}" r="2" fill="${color}" vector-effect="non-scaling-stroke"/>`); break; }
      case 'TEXT': emitText(e.text, e.startPoint, e.textHeight||2.5, e.rotation||0, color,
        e.halign===1||e.halign===4?'middle':e.halign===2?'end':'start', t); break;
      case 'MTEXT': emitText(cleanMText(e.text), e.insertionPoint, e.textHeight||e.height||2.5,
        e.rotation||0, color, 'start', t); break;
      case 'ATTRIB': case 'ATTDEF': if(e.text?.text) emitText(e.text.text, e.text.startPoint, e.text.textHeight||2.5, e.text.rotation||0, color,'start',t); break;
      case 'INSERT': {
        const blk=blocks[e.name]; if(!blk){skipped.INSERT=(skipped.INSERT||0)+1;break;}
        const rot=e.rotation||0, sx=e.xScale??1, sy=e.yScale??1;
        const local={a:Math.cos(rot)*sx,b:Math.sin(rot)*sx,c:-Math.sin(rot)*sy,d:Math.cos(rot)*sy,
          e:e.insertionPoint.x-(blk.basePoint?.x||0)*sx, f:e.insertionPoint.y-(blk.basePoint?.y||0)*sy};
        const cols=e.columnCount||1, rows=e.rowCount||1;
        for(let cx=0;cx<cols;cx++)for(let ry=0;ry<rows;ry++){
          const off={...local,e:local.e+cx*(e.columnSpacing||0),f:local.f+ry*(e.rowSpacing||0)};
          renderEntities(blk.entities, compose(t,off), {colorIndex:e.colorIndex===256?layers[e.layer]?.colorIndex:e.colorIndex}, depth+1);
        }
        for(const at of e.attribs||[]) renderEntity(at,t,ctx,colorOf(at,ctx),depth+1);
        break; }
      case 'DIMENSION': {
        const blk=blocks[e.name];
        if(blk) renderEntities(blk.entities,t,ctx,depth+1);
        else skipped.DIMENSION=(skipped.DIMENSION||0)+1;
        break; }
      case 'HATCH': {
        for(const bp of e.boundaryPaths||[]){
          const pts=[];
          for(const edge of bp.edges||[]){
            if(edge.type===1) pts.push(edge.start,edge.end);
            else if(edge.type===2) pts.push(...arcPoints(edge.center,edge.radius,edge.startAngle,edge.endAngle));
            else if(edge.vertices) pts.push(...edge.vertices);
          }
          if(pts.length) emitPath(pts,true,color,t,!!e.solidFill);
        }
        break; }
      case 'SOLID': case '3DFACE':
        emitPath([e.corner1,e.corner2,e.corner3,e.corner4].filter(Boolean),true,color,t,e.type==='SOLID'); break;
      case 'MLINE': {
        const vs=(e.vertices||[]).map(v=>v.vertex||v);
        if(vs.length>1) emitPath(vs,false,color,t); break; }
      case 'LEADER': if(e.vertices?.length) emitPath(e.vertices,false,color,t); break;
      case 'XLINE': case 'RAY': skipped[e.type]=(skipped[e.type]||0)+1; break; // infinite lines excluded from bounds
      default: skipped[e.type]=(skipped[e.type]||0)+1;
    }
  }

  const model=blocks['*Model_Space'];
  renderEntities(model?model.entities:db.entities, ID, null, 0);
  if(!isFinite(bounds.minX)) throw new Error('그릴 수 있는 도면 요소가 없습니다');
  let vb;
  if(opts.frame){
    const fr=opts.frame, pad=Math.max(fr.w,fr.h)*0.01;
    vb={x:fr.minX-pad,y:-(fr.maxY+pad),w:fr.w+pad*2,h:fr.h+pad*2};
  }else{
    const pad=Math.max(bounds.maxX-bounds.minX,bounds.maxY-bounds.minY)*0.02||1;
    vb={x:bounds.minX-pad,y:-(bounds.maxY+pad),w:(bounds.maxX-bounds.minX)+pad*2,h:(bounds.maxY-bounds.minY)+pad*2};
  }
  const lw=Math.max(vb.w,vb.h)/800; const body=parts.join('').split('__LW__').join(String(f(lw)));
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f(vb.x)} ${f(vb.y)} ${f(vb.w)} ${f(vb.h)}" width="${f(vb.w)}" height="${f(vb.h)}"><rect x="${f(vb.x)}" y="${f(vb.y)}" width="${f(vb.w)}" height="${f(vb.h)}" fill="#ffffff"/>${body}</svg>`;
  return {svg, bounds, viewBox:vb, skipped, elementCount:parts.length};
}

// 도곽(도면 틀) 감지: 닫힌 직사각형 폴리라인 후보 중 가장 바깥쪽만 남긴다
export function detectFrames(db){
  const blocks={};
  for(const b of db.tables?.BLOCK_RECORD?.entries||[]) blocks[b.name]=b;
  const cand=[];
  const ID={a:1,b:0,c:0,d:1,e:0,f:0};
  const apply=(t,p)=>({x:t.a*p.x+t.c*p.y+t.e,y:t.b*p.x+t.d*p.y+t.f});
  const compose=(t,u)=>({a:t.a*u.a+t.c*u.b,b:t.b*u.a+t.d*u.b,c:t.a*u.c+t.c*u.d,d:t.b*u.c+t.d*u.d,e:t.a*u.e+t.c*u.f+t.e,f:t.b*u.e+t.d*u.f+t.f});
  function rectOf(e,t){
    if(e.type!=='LWPOLYLINE'&&e.type!=='POLYLINE2D') return null;
    const vs=e.vertices||[];
    if(vs.length<4||vs.length>5) return null;
    if(vs.some(v=>v.bulge)) return null;
    const pts=vs.map(v=>apply(t,v));
    const xs=pts.map(p=>p.x), ys=pts.map(p=>p.y);
    const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
    const w=maxX-minX,h=maxY-minY;
    if(w<=0||h<=0) return null;
    // 모든 점이 사각형 경계 위에 있는지
    const onEdge=pts.every(p=>Math.abs(p.x-minX)<w*0.01||Math.abs(p.x-maxX)<w*0.01||Math.abs(p.y-minY)<h*0.01||Math.abs(p.y-maxY)<h*0.01);
    if(!onEdge) return null;
    const aspect=w/h; if(aspect<0.4||aspect>2.5) return null;
    return {minX,minY,maxX,maxY,w,h,area:w*h,layer:e.layer};
  }
  function walk(entities,t,depth){
    if(depth>6) return;
    for(const e of entities||[]){
      const r=rectOf(e,t); if(r) cand.push(r);
      if(e.type==='INSERT'&&blocks[e.name]){
        const blk=blocks[e.name],rot=e.rotation||0,sx=e.xScale??1,sy=e.yScale??1;
        const local={a:Math.cos(rot)*sx,b:Math.sin(rot)*sx,c:-Math.sin(rot)*sy,d:Math.cos(rot)*sy,
          e:e.insertionPoint.x-(blk.basePoint?.x||0)*sx,f:e.insertionPoint.y-(blk.basePoint?.y||0)*sy};
        walk(blk.entities,compose(t,local),depth+1);
      }
    }
  }
  const model=blocks['*Model_Space'];
  walk(model?model.entities:db.entities,ID,0);
  if(!cand.length) return [];
  const maxArea=Math.max(...cand.map(c=>c.area));
  // 가장 큰 도곽의 30% 이상 크기만 (작은 표/범례 상자 제외)
  let frames=cand.filter(c=>c.area>=maxArea*0.3);
  // 중복 제거
  frames=frames.filter((c,i)=>frames.findIndex(o=>Math.abs(o.minX-c.minX)<c.w*0.01&&Math.abs(o.minY-c.minY)<c.h*0.01&&Math.abs(o.maxX-c.maxX)<c.w*0.01&&Math.abs(o.maxY-c.maxY)<c.h*0.01)===i);
  // 다른 도곽 안에 완전히 들어간 것은 제외 (안쪽 틀)
  frames=frames.filter(c=>!frames.some(o=>o!==c&&o.minX<=c.minX&&o.minY<=c.minY&&o.maxX>=c.maxX&&o.maxY>=c.maxY&&o.area>c.area*1.05));
  // 읽기 순서: 위쪽 행부터, 왼쪽부터
  frames.sort((a,b)=>{const rowH=Math.max(a.h,b.h)*0.5; if(Math.abs(a.maxY-b.maxY)>rowH) return b.maxY-a.maxY; return a.minX-b.minX;});
  return frames;
}
