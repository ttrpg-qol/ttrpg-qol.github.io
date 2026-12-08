export const XP = {'1/8':50,'1/6':65,'1/4':100,'1/3':135,'1/2':200,1:400,2:600,3:800,4:1200,5:1600,6:2400,7:3200,8:4800,9:6400,10:9600,11:12800,12:19200,13:25600,14:38400,15:51200,16:76800,17:102400,18:153600,19:204800,20:307200,21:409600,22:614400,23:819200,24:1228800,25:1638400};
export const bands = ['Easy','Average','Challenging','Hard','Epic'];
export const budget = (apl,offset) => XP[Math.max(1,Math.min(25,apl+offset))];
export function difficulty(total,apl){ if(!total)return 'No creatures'; for(let i=4;i>=0;i--)if(total>=budget(apl,i-1))return bands[i];return 'Trivial'; }
export function crValue(cr){ const [a,b]=String(cr).split('/').map(Number);return b?a/b:a; }
