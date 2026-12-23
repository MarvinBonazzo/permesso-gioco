/** Resa finale dei colori: la curva AgX di three con un po' di contrasto e saturazione in più, come una foto al sole. */
import * as THREE from 'three';

const SEGNO = '// v = agxLook(v, look);';
const chunk = THREE.ShaderChunk as unknown as Record<string, string>;
if (chunk.tonemapping_pars_fragment.includes(SEGNO)) {
  chunk.tonemapping_pars_fragment = chunk.tonemapping_pars_fragment.replace(SEGNO, `
  color = pow( max( color * 1.03, vec3( 0.0 ) ), vec3( 1.16 ) );
  color = mix( vec3( dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ) ), color, 1.34 );`);
}
