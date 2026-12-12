// Normalize oversized phone photos and boost faint receipt ink before OCR.
export async function prepareReceipt(file: File): Promise<Blob> {
 const bitmap=await createImageBitmap(file);
 try {
  const scale=Math.min(2,2400/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
  const context=canvas.getContext('2d');if(!context)return file;
  context.fillStyle='white';context.fillRect(0,0,canvas.width,canvas.height);
  context.drawImage(bitmap,0,0,canvas.width,canvas.height);
  const pixels=context.getImageData(0,0,canvas.width,canvas.height);
  for(let i=0;i<pixels.data.length;i+=4){
   const gray=.299*pixels.data[i]+.587*pixels.data[i+1]+.114*pixels.data[i+2];
   const value=Math.max(0,Math.min(255,(gray-128)*1.35+148));
   pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=value;
  }
  context.putImageData(pixels,0,0);
  return await new Promise(resolve=>canvas.toBlob(blob=>resolve(blob||file),'image/png'));
 } finally {bitmap.close();}
}
