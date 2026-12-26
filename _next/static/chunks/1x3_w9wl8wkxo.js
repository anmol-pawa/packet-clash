(()=>{"use strict";(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,87323,18102,96108,28028,45284,a=>{var b,c=a.i(24314);class d{constructor(a){"number"==typeof a?this.rawBinaryData=new ArrayBuffer(a):a instanceof Uint8Array?this.rawBinaryData=a.buffer:this.rawBinaryData=a,this.uint32View=new Uint32Array(this.rawBinaryData),this.float32View=new Float32Array(this.rawBinaryData),this.size=this.rawBinaryData.byteLength}get int8View(){return this._int8View||(this._int8View=new Int8Array(this.rawBinaryData)),this._int8View}get uint8View(){return this._uint8View||(this._uint8View=new Uint8Array(this.rawBinaryData)),this._uint8View}get int16View(){return this._int16View||(this._int16View=new Int16Array(this.rawBinaryData)),this._int16View}get int32View(){return this._int32View||(this._int32View=new Int32Array(this.rawBinaryData)),this._int32View}get float64View(){return this._float64Array||(this._float64Array=new Float64Array(this.rawBinaryData)),this._float64Array}get bigUint64View(){return this._bigUint64Array||(this._bigUint64Array=new BigUint64Array(this.rawBinaryData)),this._bigUint64Array}view(a){return this[`${a}View`]}destroy(){this.rawBinaryData=null,this.uint32View=null,this.float32View=null,this.uint16View=null,this._int8View=null,this._uint8View=null,this._int16View=null,this._int32View=null,this._float64Array=null,this._bigUint64Array=null}static sizeOf(a){switch(a){case"int8":case"uint8":return 1;case"int16":case"uint16":return 2;case"int32":case"uint32":case"float32":return 4;default:throw Error(`${a} isn't a valid view type`)}}}var e=a.i(49864),f=a.i(48446);function g(a,b,c,d){if(c??(c=0),d??(d=Math.min(a.byteLength-c,b.byteLength)),7&c||7&d)if(3&c||3&d)new Uint8Array(b).set(new Uint8Array(a,c,d));else{let e=d/4;new Float32Array(b,0,e).set(new Float32Array(a,c,e))}else{let e=d/8;new Float64Array(b,0,e).set(new Float64Array(a,c,e))}}a.s(["f",0,g],18102);let h={normal:"normal-npm",add:"add-npm",screen:"screen-npm"};var i=((b=i||{})[b.DISABLED=0]="DISABLED",b[b.RENDERING_MASK_ADD=1]="RENDERING_MASK_ADD",b[b.MASK_ACTIVE=2]="MASK_ACTIVE",b[b.INVERSE_MASK_ACTIVE=3]="INVERSE_MASK_ACTIVE",b[b.RENDERING_MASK_REMOVE=4]="RENDERING_MASK_REMOVE",b[b.NONE=5]="NONE",b);function j(a,b){return"no-premultiply-alpha"===b.alphaMode&&h[a]||a}a.s(["U",0,i,"q",0,h],96108);var k=a.i(29281);function l(a,b){if(0===a)throw Error("Invalid value of `0` passed to `checkMaxIfStatementsInShader`");let c=b.createShader(b.FRAGMENT_SHADER);try{for(;;){let d="precision mediump float;\nvoid main(void){\nfloat test = 0.1;\n%forloop%\ngl_FragColor = vec4(0.0);\n}".replace(/%forloop%/gi,function(a){let b="";for(let c=0;c<a;++c)c>0&&(b+="\nelse "),c<a-1&&(b+=`if(test == ${c}.0){}`);return b}(a));if(b.shaderSource(c,d),b.compileShader(c),b.getShaderParameter(c,b.COMPILE_STATUS))break;a=a/2|0}}finally{b.deleteShader(c)}return a}a.s(["f",0,l],28028);let m=null;class n{constructor(){this.ids=Object.create(null),this.textures=[],this.count=0}clear(){for(let a=0;a<this.count;a++){let b=this.textures[a];this.textures[a]=null,this.ids[b.uid]=null}this.count=0}}class o{constructor(){this.renderPipeId="batch",this.action="startBatch",this.start=0,this.size=0,this.textures=new n,this.blendMode="normal",this.topology="triangle-strip",this.canBundle=!0}destroy(){this.textures=null,this.gpuBindGroup=null,this.bindGroup=null,this.batcher=null,this.elements=null}}let p=[],q=0;function r(){return q>0?p[--q]:new o}function s(a){a.elements=null,p[q++]=a}f.f.register({clear:()=>{if(p.length>0)for(let a of p)a&&a.destroy();p.length=0,q=0}});let t=0,u=class a{constructor(b){this.uid=(0,c.f)("batcher"),this.dirty=!0,this.batchIndex=0,this.batches=[],this._elements=[],(b={...a.defaultOptions,...b}).maxTextures||((0,e.K)("v8.8.0","maxTextures is a required option for Batcher now, please pass it in the options"),b.maxTextures=function(){if(m)return m;let a=(0,k.f)();return m=l(m=a.getParameter(a.MAX_TEXTURE_IMAGE_UNITS),a),a.getExtension("WEBGL_lose_context")?.loseContext(),m}());let{maxTextures:f,attributesInitialSize:g,indicesInitialSize:h}=b;this.attributeBuffer=new d(4*g),this.indexBuffer=new Uint16Array(h),this.maxTextures=f}begin(){this.elementSize=0,this.elementStart=0,this.indexSize=0,this.attributeSize=0;for(let a=0;a<this.batchIndex;a++)s(this.batches[a]);this.batchIndex=0,this._batchIndexStart=0,this._batchIndexSize=0,this.dirty=!0}add(a){this._elements[this.elementSize++]=a,a._indexStart=this.indexSize,a._attributeStart=this.attributeSize,a._batcher=this,this.indexSize+=a.indexSize,this.attributeSize+=a.attributeSize*this.vertexSize}checkAndUpdateTexture(a,b){let c=a._batch.textures.ids[b._source.uid];return(!!c||0===c)&&(a._textureId=c,a.texture=b,!0)}updateElement(a){this.dirty=!0;let b=this.attributeBuffer;a.packAsQuad?this.packQuadAttributes(a,b.float32View,b.uint32View,a._attributeStart,a._textureId):this.packAttributes(a,b.float32View,b.uint32View,a._attributeStart,a._textureId)}break(a){let b=this._elements;if(!b[this.elementStart])return;let c=r(),d=c.textures;d.clear();let e=b[this.elementStart],f=j(e.blendMode,e.texture._source),g=e.topology;4*this.attributeSize>this.attributeBuffer.size&&this._resizeAttributeBuffer(4*this.attributeSize),this.indexSize>this.indexBuffer.length&&this._resizeIndexBuffer(this.indexSize);let h=this.attributeBuffer.float32View,i=this.attributeBuffer.uint32View,k=this.indexBuffer,l=this._batchIndexSize,m=this._batchIndexStart,n="startBatch",o=[],p=this.maxTextures;for(let e=this.elementStart;e<this.elementSize;++e){let q=b[e];b[e]=null;let s=q.texture._source,u=j(q.blendMode,s),v=f!==u||g!==q.topology;if(s._batchTick===t&&!v){q._textureId=s._textureBindLocation,l+=q.indexSize,q.packAsQuad?(this.packQuadAttributes(q,h,i,q._attributeStart,q._textureId),this.packQuadIndex(k,q._indexStart,q._attributeStart/this.vertexSize)):(this.packAttributes(q,h,i,q._attributeStart,q._textureId),this.packIndex(q,k,q._indexStart,q._attributeStart/this.vertexSize)),q._batch=c,o.push(q);continue}s._batchTick=t,(d.count>=p||v)&&(this._finishBatch(c,m,l-m,d,f,g,a,n,o),n="renderBatch",m=l,f=u,g=q.topology,(d=(c=r()).textures).clear(),o=[],++t),q._textureId=s._textureBindLocation=d.count,d.ids[s.uid]=d.count,d.textures[d.count++]=s,q._batch=c,o.push(q),l+=q.indexSize,q.packAsQuad?(this.packQuadAttributes(q,h,i,q._attributeStart,q._textureId),this.packQuadIndex(k,q._indexStart,q._attributeStart/this.vertexSize)):(this.packAttributes(q,h,i,q._attributeStart,q._textureId),this.packIndex(q,k,q._indexStart,q._attributeStart/this.vertexSize))}d.count>0&&(this._finishBatch(c,m,l-m,d,f,g,a,n,o),m=l,++t),this.elementStart=this.elementSize,this._batchIndexStart=m,this._batchIndexSize=l}_finishBatch(a,b,c,d,e,f,g,h,i){a.gpuBindGroup=null,a.bindGroup=null,a.action=h,a.batcher=this,a.textures=d,a.blendMode=e,a.topology=f,a.start=b,a.size=c,a.elements=i,++t,this.batches[this.batchIndex++]=a,g.add(a)}finish(a){this.break(a)}ensureAttributeBuffer(a){4*a<=this.attributeBuffer.size||this._resizeAttributeBuffer(4*a)}ensureIndexBuffer(a){a<=this.indexBuffer.length||this._resizeIndexBuffer(a)}_resizeAttributeBuffer(a){let b=new d(Math.max(a,2*this.attributeBuffer.size));g(this.attributeBuffer.rawBinaryData,b.rawBinaryData),this.attributeBuffer=b}_resizeIndexBuffer(a){let b=this.indexBuffer,c=Math.max(a,1.5*b.length),d=(c+=c%2)>65535?new Uint32Array(c):new Uint16Array(c);if(d.BYTES_PER_ELEMENT!==b.BYTES_PER_ELEMENT)for(let a=0;a<b.length;a++)d[a]=b[a];else g(b.buffer,d.buffer);this.indexBuffer=d}packQuadIndex(a,b,c){a[b]=c+0,a[b+1]=c+1,a[b+2]=c+2,a[b+3]=c+0,a[b+4]=c+2,a[b+5]=c+3}packIndex(a,b,c,d){let e=a.indices,f=a.indexSize,g=a.indexOffset,h=a.attributeOffset;for(let a=0;a<f;a++)b[c++]=d+e[a+g]-h}destroy(a={}){if(null!==this.batches){for(let a=0;a<this.batchIndex;a++)s(this.batches[a]);this.batches=null,this.geometry.destroy(!0),this.geometry=null,a.shader&&(this.shader?.destroy(),this.shader=null);for(let a=0;a<this._elements.length;a++)this._elements[a]&&(this._elements[a]._batch=null);this._elements=null,this.indexBuffer=null,this.attributeBuffer.destroy(),this.attributeBuffer=null}}};u.defaultOptions={maxTextures:null,attributesInitialSize:4,indicesInitialSize:6},a.s(["f",0,u],87323);var v=a.i(85465),w=a.i(64957),x=a.i(60406);let y=new Float32Array(1),z=new Uint32Array(1);class A extends x.f{constructor(){let a=new v.f({data:y,label:"attribute-batch-buffer",usage:w.f.VERTEX|w.f.COPY_DST,shrinkToFit:!1});super({attributes:{aPosition:{buffer:a,format:"float32x2",stride:24,offset:0},aUV:{buffer:a,format:"float32x2",stride:24,offset:8},aColor:{buffer:a,format:"unorm8x4",stride:24,offset:16},aTextureIdAndRound:{buffer:a,format:"uint16x2",stride:24,offset:20}},indexBuffer:new v.f({data:z,label:"index-batch-buffer",usage:w.f.INDEX|w.f.COPY_DST,shrinkToFit:!1})})}}a.s(["f",0,A],45284)},97828,a=>{var b=a.i(47760),c=a.i(87323),d=a.i(45284),e=a.i(81491),f=a.i(68372),g=a.i(11588),h=a.i(55443),i=a.i(77953),j=a.i(65654);class k extends j.f{constructor(a){super({glProgram:(0,e.L)({name:"batch",bits:[f.z,(0,g.k)(a),h.a]}),gpuProgram:(0,e.M)({name:"batch",bits:[f.O,(0,g.u)(a),h.Z]}),resources:{batchSamplers:(0,i.f)(a)}}),this.maxTextures=a}}let l=null,m=class a extends c.f{constructor(b){super(b),this.geometry=new d.f,this.name=a.extension.name,this.vertexSize=6,l??(l=new k(b.maxTextures)),this.shader=l}packAttributes(a,b,c,d,e){let f=e<<16|65535&a.roundPixels,g=a.transform,h=g.a,i=g.b,j=g.c,k=g.d,l=g.tx,m=g.ty,{positions:n,uvs:o}=a,p=a.color,q=a.attributeOffset,r=q+a.attributeSize;for(let a=q;a<r;a++){let e=2*a,g=n[e],q=n[e+1];b[d++]=h*g+j*q+l,b[d++]=k*q+i*g+m,b[d++]=o[e],b[d++]=o[e+1],c[d++]=p,c[d++]=f}}packQuadAttributes(a,b,c,d,e){let f=a.texture,g=a.transform,h=g.a,i=g.b,j=g.c,k=g.d,l=g.tx,m=g.ty,n=a.bounds,o=n.maxX,p=n.minX,q=n.maxY,r=n.minY,s=f.uvs,t=a.color,u=e<<16|65535&a.roundPixels;b[d+0]=h*p+j*r+l,b[d+1]=k*r+i*p+m,b[d+2]=s.x0,b[d+3]=s.y0,c[d+4]=t,c[d+5]=u,b[d+6]=h*o+j*r+l,b[d+7]=k*r+i*o+m,b[d+8]=s.x1,b[d+9]=s.y1,c[d+10]=t,c[d+11]=u,b[d+12]=h*o+j*q+l,b[d+13]=k*q+i*o+m,b[d+14]=s.x2,b[d+15]=s.y2,c[d+16]=t,c[d+17]=u,b[d+18]=h*p+j*q+l,b[d+19]=k*q+i*p+m,b[d+20]=s.x3,b[d+21]=s.y3,c[d+22]=t,c[d+23]=u}_updateMaxTextures(a){this.shader.maxTextures!==a&&(l=new k(a),this.shader=l)}destroy(){this.shader=null,super.destroy()}};m.extension={type:[b.x.Batcher],name:"default"},a.s(["f",0,m],97828)},81491,68372,11588,55443,a=>{var b=a.i(81107),c=a.i(27076),d=a.i(85830);function e(a,b,c){if(a)for(let e in a){let f=b[e.toLocaleLowerCase()];if(f){let b=a[e];"header"===e&&(b=b.replace(/@in\s+[^;]+;\s*/g,"").replace(/@out\s+[^;]+;\s*/g,"")),c&&f.push(`//----${c}----//`),f.push(b)}else(0,d.f)(`${e} placement hook does not exist in shader`)}}let f=/\{\{(.*?)\}\}/g;function g(a){let b={};return(a.match(f)?.map(a=>a.replace(/[{()}]/g,""))??[]).forEach(a=>{b[a]=[]}),b}function h(a,b){let c,d=/@in\s+([^;]+);/g;for(;null!==(c=d.exec(a));)b.push(c[1])}function i(a,b,c=!1){let d=[];h(b,d),a.forEach(a=>{a.header&&h(a.header,d)}),c&&d.sort();let e=d.map((a,b)=>`       @location(${b}) ${a},`).join("\n"),f=b.replace(/@in\s+[^;]+;\s*/g,"");return f.replace("{{in}}",`
${e}
`)}function j(a,b){let c,d=/@out\s+([^;]+);/g;for(;null!==(c=d.exec(a));)b.push(c[1])}function k(a,b){let c=a;for(let a in b){let d=b[a];c=d.join("\n").length?c.replace(`{{${a}}}`,`//-----${a} START-----//
${d.join("\n")}
//----${a} FINISH----//`):c.replace(`{{${a}}}`,"")}return c}let l=Object.create(null),m=new Map,n=0;function o(a,b){return b.map(a=>(m.has(a)||m.set(a,n++),m.get(a))).sort((a,b)=>a-b).join("-")+a.vertex+a.fragment}function p(a,b,c){let d=g(a),f=g(b);return c.forEach(a=>{e(a.vertex,d,a.name),e(a.fragment,f,a.name)}),{vertex:k(a,d),fragment:k(b,f)}}let q=`
    @in aPosition: vec2<f32>;
    @in aUV: vec2<f32>;

    @out @builtin(position) vPosition: vec4<f32>;
    @out vUV : vec2<f32>;
    @out vColor : vec4<f32>;

    {{header}}

    struct VSOutput {
        {{struct}}
    };

    @vertex
    fn main( {{in}} ) -> VSOutput {

        var worldTransformMatrix = globalUniforms.uWorldTransformMatrix;
        var modelMatrix = mat3x3<f32>(
            1.0, 0.0, 0.0,
            0.0, 1.0, 0.0,
            0.0, 0.0, 1.0
          );
        var position = aPosition;
        var uv = aUV;

        {{start}}

        vColor = vec4<f32>(1., 1., 1., 1.);

        {{main}}

        vUV = uv;

        var modelViewProjectionMatrix = globalUniforms.uProjectionMatrix * worldTransformMatrix * modelMatrix;

        vPosition =  vec4<f32>((modelViewProjectionMatrix *  vec3<f32>(position, 1.0)).xy, 0.0, 1.0);

        vColor *= globalUniforms.uWorldColorAlpha;

        {{end}}

        {{return}}
    };
`,r=`
    @in vUV : vec2<f32>;
    @in vColor : vec4<f32>;

    {{header}}

    @fragment
    fn main(
        {{in}}
      ) -> @location(0) vec4<f32> {

        {{start}}

        var outColor:vec4<f32>;

        {{main}}

        var finalColor:vec4<f32> = outColor * vColor;

        {{end}}

        return finalColor;
      };
`,s=`
    in vec2 aPosition;
    in vec2 aUV;

    out vec4 vColor;
    out vec2 vUV;

    {{header}}

    void main(void){

        mat3 worldTransformMatrix = uWorldTransformMatrix;
        mat3 modelMatrix = mat3(
            1.0, 0.0, 0.0,
            0.0, 1.0, 0.0,
            0.0, 0.0, 1.0
          );
        vec2 position = aPosition;
        vec2 uv = aUV;

        {{start}}

        vColor = vec4(1.);

        {{main}}

        vUV = uv;

        mat3 modelViewProjectionMatrix = uProjectionMatrix * worldTransformMatrix * modelMatrix;

        gl_Position = vec4((modelViewProjectionMatrix * vec3(position, 1.0)).xy, 0.0, 1.0);

        vColor *= uWorldColorAlpha;

        {{end}}
    }
`,t=`

    in vec4 vColor;
    in vec2 vUV;

    out vec4 finalColor;

    {{header}}

    void main(void) {

        {{start}}

        vec4 outColor;

        {{main}}

        finalColor = outColor * vColor;

        {{end}}
    }
`,u={name:"global-uniforms-bit",vertex:{header:`
        struct GlobalUniforms {
            uProjectionMatrix:mat3x3<f32>,
            uWorldTransformMatrix:mat3x3<f32>,
            uWorldColorAlpha: vec4<f32>,
            uResolution: vec2<f32>,
        }

        @group(0) @binding(0) var<uniform> globalUniforms : GlobalUniforms;
        `}},v={name:"global-uniforms-bit",vertex:{header:`
          uniform mat3 uProjectionMatrix;
          uniform mat3 uWorldTransformMatrix;
          uniform vec4 uWorldColorAlpha;
          uniform vec2 uResolution;
        `}};a.s(["L",0,function({bits:a,name:c}){return new b.f({name:c,...function({template:a,bits:b}){let c=o(a,b);return l[c]||(l[c]=p(a.vertex,a.fragment,b)),l[c]}({template:{vertex:s,fragment:t},bits:[v,...a]})})},"M",0,function({bits:a,name:b}){let d=function({template:a,bits:b}){let c=o(a,b);if(l[c])return l[c];let{vertex:d,fragment:e}=function(a,b){var c;let d,e,f,g,h,k=b.map(a=>a.vertex).filter(a=>!!a),l=b.map(a=>a.fragment).filter(a=>!!a),m=i(k,a.vertex,!0);return d=[],j(c=m,d),k.forEach(a=>{a.header&&j(a.header,d)}),e=0,f=d.sort().map(a=>a.indexOf("builtin")>-1?a:`@location(${e++}) ${a}`).join(",\n"),g=d.sort().map(a=>`       var ${a.replace(/@.*?\s+/g,"")};`).join("\n"),h=`return VSOutput(
            ${d.sort().map(a=>{let b;return` ${(b=/\b(\w+)\s*:/g.exec(a))?b[1]:""}`}).join(",\n")});`,{vertex:m=c.replace(/@out\s+[^;]+;\s*/g,"").replace("{{struct}}",`
${f}
`).replace("{{start}}",`
${g}
`).replace("{{return}}",`
${h}
`),fragment:i(l,a.fragment,!0)}}(a,b);return l[c]=p(d,e,b),l[c]}({template:{fragment:r,vertex:q},bits:[u,...a]});return c.f.from({name:b,vertex:{source:d.vertex,entryPoint:"main"},fragment:{source:d.fragment,entryPoint:"main"}})}],81491);let w={name:"color-bit",vertex:{header:`
            @in aColor: vec4<f32>;
        `,main:`
            vColor *= vec4<f32>(aColor.rgb * aColor.a, aColor.a);
        `}},x={name:"color-bit",vertex:{header:`
            in vec4 aColor;
        `,main:`
            vColor *= vec4(aColor.rgb * aColor.a, aColor.a);
        `}};a.s(["O",0,w,"z",0,x],68372);let y={},z={};a.s(["k",0,function(a){return z[a]||(z[a]={name:"texture-batch-bit",vertex:{header:`
                in vec2 aTextureIdAndRound;
                out float vTextureId;

            `,main:`
                vTextureId = aTextureIdAndRound.y;
            `,end:`
                if(aTextureIdAndRound.x == 1.)
                {
                    gl_Position.xy = roundPixels(gl_Position.xy, uResolution);
                }
            `},fragment:{header:`
                in float vTextureId;

                uniform sampler2D uTextures[${a}];

            `,main:`

                ${function(a){let b=[];for(let c=0;c<a;c++)c>0&&b.push("else"),c<a-1&&b.push(`if(vTextureId < ${c}.5)`),b.push("{"),b.push(`	outColor = texture(uTextures[${c}], vUV);`),b.push("}");return b.join("\n")}(a)}
            `}}),z[a]},"u",0,function(a){return y[a]||(y[a]={name:"texture-batch-bit",vertex:{header:`
                @in aTextureIdAndRound: vec2<u32>;
                @out @interpolate(flat) vTextureId : u32;
            `,main:`
                vTextureId = aTextureIdAndRound.y;
            `,end:`
                if(aTextureIdAndRound.x == 1)
                {
                    vPosition = vec4<f32>(roundPixels(vPosition.xy, globalUniforms.uResolution), vPosition.zw);
                }
            `},fragment:{header:`
                @in @interpolate(flat) vTextureId: u32;

                ${function(a){let b=[];if(1===a)b.push("@group(1) @binding(0) var textureSource1: texture_2d<f32>;"),b.push("@group(1) @binding(1) var textureSampler1: sampler;");else{let c=0;for(let d=0;d<a;d++)b.push(`@group(1) @binding(${c++}) var textureSource${d+1}: texture_2d<f32>;`),b.push(`@group(1) @binding(${c++}) var textureSampler${d+1}: sampler;`)}return b.join("\n")}(a)}
            `,main:`
                var uvDx = dpdx(vUV);
                var uvDy = dpdy(vUV);

                ${function(a){let b=[];if(1===a)b.push("outColor = textureSampleGrad(textureSource1, textureSampler1, vUV, uvDx, uvDy);");else{b.push("switch vTextureId {");for(let c=0;c<a;c++)c===a-1?b.push("  default:{"):b.push(`  case ${c}:{`),b.push(`      outColor = textureSampleGrad(textureSource${c+1}, textureSampler${c+1}, vUV, uvDx, uvDy);`),b.push("      break;}");b.push("}")}return b.join("\n")}(a)}
            `}}),y[a]}],11588);let A={name:"round-pixels-bit",vertex:{header:`
            fn roundPixels(position: vec2<f32>, targetSize: vec2<f32>) -> vec2<f32>
            {
                return (floor(((position * 0.5 + 0.5) * targetSize) + 0.5) / targetSize) * 2.0 - 1.0;
            }
        `}},B={name:"round-pixels-bit",vertex:{header:`
            vec2 roundPixels(vec2 position, vec2 targetSize)
            {
                return (floor(((position * 0.5 + 0.5) * targetSize) + 0.5) / targetSize) * 2.0 - 1.0;
            }
        `}};a.s(["Z",0,A,"a",0,B],55443)},77953,a=>{var b=a.i(32543);let c={};a.s(["f",0,function(a){let d=c[a];if(d)return d;let e=new Int32Array(a);for(let b=0;b<a;b++)e[b]=b;return c[a]=new b.f({uTextures:{value:e,type:"i32",size:a}},{isStatic:!0})}])},2351,55364,69510,3197,a=>{let b;var c,d=a.i(57471),e=a.i(47760);let f=[];e.H.handleByNamedList(e.x.Environment,f);var g=a.i(50147);function h(){if("boolean"==typeof b)return b;try{let a=Function("param1","param2","param3","return param1[param2] === param3;");b=!0===a({a:"b"},"a","b")}catch(a){b=!1}return b}a.s(["f",0,h],55364);var i=a.i(24314),j=a.i(49864),k=a.i(48446),l=((c=l||{})[c.NONE=0]="NONE",c[c.COLOR=16384]="COLOR",c[c.STENCIL=1024]="STENCIL",c[c.DEPTH=256]="DEPTH",c[c.COLOR_DEPTH=16640]="COLOR_DEPTH",c[c.COLOR_STENCIL=17408]="COLOR_STENCIL",c[c.DEPTH_STENCIL=1280]="DEPTH_STENCIL",c[c.ALL=17664]="ALL",c);a.s(["f",0,l],69510);class m{constructor(a){this.items=[],this._name=a}emit(a,b,c,d,e,f,g,h){let{name:i,items:j}=this;for(let k=0,l=j.length;k<l;k++)j[k][i](a,b,c,d,e,f,g,h);return this}add(a){return a[this._name]&&(this.remove(a),this.items.push(a)),this}remove(a){let b=this.items.indexOf(a);return -1!==b&&this.items.splice(b,1),this}contains(a){return -1!==this.items.indexOf(a)}removeAll(){return this.items.length=0,this}destroy(){this.removeAll(),this.items=null,this._name=null}get empty(){return 0===this.items.length}get name(){return this._name}}a.s(["f",0,m],3197);var n=a.i(95932);let o=["init","destroy","contextChange","resolutionChange","resetState","renderEnd","renderStart","render","update","postrender","prerender"],p=class a extends n.f{constructor(a){super(),this.tick=0,this.uid=(0,i.f)("renderer"),this.runners=Object.create(null),this.renderPipes=Object.create(null),this._initOptions={},this._systemsHash=Object.create(null),this.type=a.type,this.name=a.name,this.config=a;let b=[...o,...this.config.runners??[]];this._addRunners(...b),this._unsafeEvalCheck()}async init(b={}){let c=!0===b.skipExtensionImports||!1===b.manageImports;for(let a in await async function(a){if(!a)for(let a=0;a<f.length;a++){let b=f[a];if(b.value.test())return void await b.value.load()}}(c),!c&&this.config.loaders&&await Promise.all(this.config.loaders.map(a=>a.value.load())),this._addSystems(this.config.systems),this._addPipes(this.config.renderPipes,this.config.renderPipeAdaptors),this._systemsHash)b={...this._systemsHash[a].constructor.defaultOptions,...b};b={...a.defaultOptions,...b},this._roundPixels=+!!b.roundPixels;for(let a=0;a<this.runners.init.items.length;a++)await this.runners.init.items[a].init(b);this._initOptions=b}render(a,b){this.tick++;let c=a;if(c instanceof g.t&&(c={container:c},b&&((0,j.K)(j.e,"passing a second argument is deprecated, please use render options instead"),c.target=b.renderTexture)),c.target||(c.target=this.view.renderTarget),c.target===this.view.renderTarget&&(this._lastObjectRendered=c.container,c.clearColor??(c.clearColor=this.background.colorRgba),c.clear??(c.clear=this.background.clearBeforeRender)),c.clearColor){let a=Array.isArray(c.clearColor)&&4===c.clearColor.length;c.clearColor=a?c.clearColor:d.f.shared.setValue(c.clearColor).toArray()}c.transform||(c.container.updateLocalTransform(),c.transform=c.container.localTransform),c.container.visible&&(c.container.enableRenderGroup(),this.runners.prerender.emit(c),this.runners.renderStart.emit(c),this.runners.render.emit(c),this.runners.renderEnd.emit(c),this.runners.postrender.emit(c))}resize(a,b,c){let d=this.view.resolution;this.view.resize(a,b,c),this.emit("resize",this.view.screen.width,this.view.screen.height,this.view.resolution),void 0!==c&&c!==d&&this.runners.resolutionChange.emit(c)}clear(a={}){a.target||(a.target=this.renderTarget.renderTarget),a.clearColor||(a.clearColor=this.background.colorRgba),a.clear??(a.clear=l.ALL);let{clear:b,clearColor:c,target:e,mipLevel:f,layer:g}=a;d.f.shared.setValue(c??this.background.colorRgba),this.renderTarget.clear(e,b,d.f.shared.toArray(),f??0,g??0)}get resolution(){return this.view.resolution}set resolution(a){this.view.resolution=a,this.runners.resolutionChange.emit(a)}get width(){return this.view.texture.frame.width}get height(){return this.view.texture.frame.height}get canvas(){return this.view.canvas}get lastObjectRendered(){return this._lastObjectRendered}get renderingToScreen(){return this.renderTarget.renderingToScreen}get screen(){return this.view.screen}_addRunners(...a){a.forEach(a=>{this.runners[a]=new m(a)})}_addSystems(a){let b;for(b in a){let c=a[b];this._addSystem(c.value,c.name)}}_addSystem(a,b){let c=new a(this);if(this[b])throw Error(`Whoops! The name "${b}" is already in use`);for(let a in this[b]=c,this._systemsHash[b]=c,this.runners)this.runners[a].add(c);return this}_addPipes(a,b){let c=b.reduce((a,b)=>(a[b.name]=b.value,a),{});a.forEach(a=>{let b=a.value,d=a.name,e=c[d];this.renderPipes[d]=new b(this,e?new e:null),this.runners.destroy.add(this.renderPipes[d])})}destroy(a=!1){this.runners.destroy.items.reverse(),this.runners.destroy.emit(a),(!0===a||"object"==typeof a&&a.releaseGlobalResources)&&k.f.release(),Object.values(this.runners).forEach(a=>{a.destroy()}),this._systemsHash=null,this.renderPipes=null,this.removeAllListeners()}generateTexture(a){return this.textureGenerator.generateTexture(a)}get roundPixels(){return!!this._roundPixels}_unsafeEvalCheck(){if(!h())throw Error("Current environment does not allow unsafe-eval, please use pixi.js/unsafe-eval module to enable support.")}resetState(){this.runners.resetState.emit()}};p.defaultOptions={resolution:1,failIfMajorPerformanceCaveat:!1,roundPixels:!1},a.s(["f",0,p],2351)},89506,a=>{a.s(["f",0,function(a,b,c){let d=(a>>24&255)/255;b[c++]=(255&a)/255*d,b[c++]=(a>>8&255)/255*d,b[c++]=(a>>16&255)/255*d,b[c++]=d}])},40766,a=>{a.s(["f",0,class{constructor(){this.batcherName="default",this.topology="triangle-list",this.attributeSize=4,this.indexSize=6,this.packAsQuad=!0,this.roundPixels=0,this._attributeStart=0,this._batcher=null,this._batch=null}get blendMode(){return this.renderable.groupBlendMode}get color(){return this.renderable.groupColorAlpha}reset(){this.renderable=null,this.texture=null,this._batcher=null,this._batch=null,this.bounds=null}destroy(){this.reset()}}])},33219,a=>{a.s(["f",0,class{constructor(a){this.items=Object.create(null);let{renderer:b,type:c,onUnload:d,priority:e,name:f}=a;this._renderer=b,b.gc.addResourceHash(this,"items",c,e??0),this._onUnload=d,this.name=f}add(a){return!this.items[a.uid]&&(this.items[a.uid]=a,a.once("unload",this.remove,this),a._gcLastUsed=this._renderer.gc.now,!0)}remove(a,...b){if(!this.items[a.uid])return;let c=a._gpuData[this._renderer.uid];c&&(this._onUnload?.(a,...b),a.off("unload",this.remove,this),c.destroy(),a._gpuData[this._renderer.uid]=null,this.items[a.uid]=null)}removeAll(...a){Object.values(this.items).forEach(b=>b&&this.remove(b,...a))}destroy(...a){this.removeAll(...a),this.items=Object.create(null),this._renderer=null,this._onUnload=null}}])},81834,49372,a=>{var b=a.i(47760);a.i(95932);let c="8.22.0";a.s(["f",0,c],49372);class d{static init(){globalThis.__PIXI_APP_INIT__?.(this,c)}static destroy(){}}d.extension=b.x.Application;class e{constructor(a){this._renderer=a}init(){globalThis.__PIXI_RENDERER_INIT__?.(this._renderer,c)}destroy(){this._renderer=null}}e.extension={type:[b.x.WebGLSystem,b.x.WebGPUSystem],name:"initHook",priority:-10},a.s(["L",0,d,"b",0,e],81834)}]);})()