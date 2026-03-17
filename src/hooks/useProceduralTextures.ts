import { useMemo, useEffect } from 'react';
import * as THREE from 'three';

export const useProceduralTextures = (season: string) => {
  const grassCanvas = useMemo(() => document.createElement('canvas'), []);
  const grassTex = useMemo(() => new THREE.CanvasTexture(grassCanvas), [grassCanvas]);
  const barkCanvas = useMemo(() => document.createElement('canvas'), []);
  const barkTex = useMemo(() => new THREE.CanvasTexture(barkCanvas), [barkCanvas]);
  const thatchCanvas = useMemo(() => document.createElement('canvas'), []);
  const thatchTex = useMemo(() => new THREE.CanvasTexture(thatchCanvas), [thatchCanvas]);

  useEffect(() => {
    grassCanvas.width = 512;
    grassCanvas.height = 512;
    const gCtx = grassCanvas.getContext('2d');
    if (gCtx) {
      let baseColor, spotColor1, spotColor2;
      switch(season) {
        case 'spring': baseColor = '#a8d08d'; spotColor1 = '#8ab060'; spotColor2 = '#b9df9e'; break;
        case 'summer': baseColor = '#8ab060'; spotColor1 = '#7a9c54'; spotColor2 = '#9bc46b'; break;
        case 'autumn': baseColor = '#e8c361'; spotColor1 = '#d4a040'; spotColor2 = '#f2d87e'; break;
        case 'winter': baseColor = '#f0f8ff'; spotColor1 = '#e0ffff'; spotColor2 = '#ffffff'; break;
        default: baseColor = '#8ab060'; spotColor1 = '#7a9c54'; spotColor2 = '#9bc46b';
      }
      gCtx.fillStyle = baseColor;
      gCtx.fillRect(0, 0, 512, 512);
      for(let i=0; i<4000; i++) {
        gCtx.fillStyle = Math.random() > 0.5 ? spotColor1 : spotColor2;
        gCtx.fillRect(Math.random()*512, Math.random()*512, 6, 6);
      }
    }
    grassTex.wrapS = THREE.RepeatWrapping;
    grassTex.wrapT = THREE.RepeatWrapping;
    grassTex.repeat.set(6, 6);
    grassTex.needsUpdate = true;
  }, [season, grassCanvas, grassTex]);

  useEffect(() => {
    barkCanvas.width = 512;
    barkCanvas.height = 512;
    const bCtx = barkCanvas.getContext('2d');
    if (bCtx) {
      bCtx.fillStyle = '#5d4037';
      bCtx.fillRect(0, 0, 512, 512);
      bCtx.fillStyle = '#3e2723';
      for(let i=0; i<300; i++) {
        bCtx.fillRect(Math.random()*512, 0, 2 + Math.random()*4, 512);
      }
    }
    barkTex.wrapS = THREE.RepeatWrapping;
    barkTex.wrapT = THREE.RepeatWrapping;
    barkTex.repeat.set(2, 1);
    barkTex.needsUpdate = true;
  }, [barkCanvas, barkTex]);

  useEffect(() => {
    thatchCanvas.width = 512;
    thatchCanvas.height = 512;
    const tCtx = thatchCanvas.getContext('2d');
    if (tCtx) {
      tCtx.fillStyle = '#d4c07b';
      tCtx.fillRect(0, 0, 512, 512);
      tCtx.fillStyle = '#bda85d';
      for(let i=0; i<500; i++) {
        tCtx.fillRect(Math.random()*512, Math.random()*512, 2, 20 + Math.random()*30);
      }
    }
    thatchTex.wrapS = THREE.RepeatWrapping;
    thatchTex.wrapT = THREE.RepeatWrapping;
    thatchTex.repeat.set(4, 4);
    thatchTex.needsUpdate = true;
  }, [thatchCanvas, thatchTex]);

  return { grassTex, barkTex, thatchTex };
};
