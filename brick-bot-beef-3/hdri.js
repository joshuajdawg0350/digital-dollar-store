/* HDRI lighting: each arena's own panorama, expanded to high dynamic range, lights and reflects in the bricks. */
(function(host){
'use strict';
let sheet=null,want=-1,have=-1;
const load=()=>{const im=new Image();im.onload=()=>{try{const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0);sheet=x.getImageData(0,0,im.width,im.height);if(want>=0){const z=want;want=-1;host.setHDRI(z)}}catch(e){}};im.src='hdri.png?v=63'};
host.setHDRI=function(zone){
 if(zone===want&&have===zone)return;want=zone;const t=host.brickProbe;if(!sheet||!t||have===zone)return;
 const d=sheet.data,o=t.image.data;for(let j=0;j<64;j++)for(let i=0;i<128;i++){const a=((zone*64+j)*256+i)*4,k=((63-j)*128+i)*4;o[k]=d[a];o[k+1]=d[a+1];o[k+2]=d[a+2];o[k+3]=d[a+128*4]}
 have=zone;t.needsUpdate=true
};
load()
})(window);
