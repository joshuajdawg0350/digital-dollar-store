/* A second camera can inspect the working scenery without a fighter or HUD.
   The same sets and simulated terrain are visible from every combat camera. */
(function(host){
'use strict';
const {sin,cos,PI,max,min}=Math;
const clamp=(x,a,b)=>max(a,min(b,x));
host.venueCamera=function(s,battle,t,p,manualX=0,manualY=0){
 const i=s.zone,cam=s.camera,aspect=s.width/s.height;
 const fov=[43,43,48,46,40][i]+clamp((1.58-aspect)*22,0,32);
 const arc=p*.57,step=sin(arc),drift=cos(arc);
 // Orbit the bridge and presses, then slide alongside the train.
 const [x,y,z,tx,ty,tz]=[
   [-6.2*drift,7.42+1.36*step,4.75+2.8*step,2.25*step,4.55,-9.2],
   [-6.64*drift,5.75+2.16*cos(arc*.91),6.44+2.11*step,1.74*step,2.64,-8.36],
   [-6.55*drift,4.23+2.92*step,5.5+3.14*step,.65*step,1.91,-11.9],
   [-6.42*drift,5.76+2.5*step,6.83+1.38*step,3.68*step,2.5,-9.5],
   [-8.16*drift,7.47+1.92*step,4.74+1.73*step,1.36*step,4.58,-10]
 ][i];
 cam.fov=fov;cam.aspect=aspect;
 const u=x+manualX*6.2,v=y+manualY*3.6;
 cam.position.set(u,v,z);
 cam.lookAt(tx+manualX*5,ty+manualY*1.8,tz);cam.updateProjectionMatrix();cam.updateMatrixWorld();
 s.camX=u;s.camY=v;s.unit=s.height/(2*Math.tan(PI*fov/360)*Math.hypot(u-tx,v-ty,z-tz));
 s.inMenu=false;s.tour=true;s.reveal=1;s.arrivalOffset=0;
 // Render to the top canvas to leave any previous WebGL submission covered.
 drawSky(s,s.ctx,t,battle)
};
})(globalThis);
