import type { SVGProps } from 'react';
type Name = 'menu' | 'close' | 'play' | 'pause' | 'down' | 'key' | 'info';
const paths: Record<Name, string> = { menu:'M4 7h16M4 12h16M4 17h16',close:'m6 6 12 12M18 6 6 18',play:'m9 5 11 7-11 7Z',pause:'M9 5v14M15 5v14',down:'M12 4v15m-6-6 6 6 6-6',key:'M15 3a6 6 0 0 0-5.6 8.1L3 17.5V21h3.5l2-2H11v-2.5l2-2A6 6 0 1 0 15 3Zm2 6h.01',info:'M12 11v5m0-8h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z' };
export default function Icon({name,...props}:SVGProps<SVGSVGElement>&{name:Name}) {return <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" {...props}><path d={paths[name]}/></svg>}
