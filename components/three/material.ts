// Filament imprimé : fines couches sur les flancs, passes en diagonale sur les dessus, coupe pendant l'impression,
// lumière qui traverse la paroi (photophore). Un seul programme graphique pour tous les objets.
import * as THREE from "three";

export type PlaUniforms = {
  uCut: { value: number }; // hauteur imprimée ; au-dessus, rien n'existe encore
  uIris: { value: number }; // filament irisé (0 à 1)
  uNight: { value: number }; // photophore allumé (0 à 1)
  uTint: { value: THREE.Color }; // couleur de la paroi intérieure
  uFlame: { value: THREE.Vector4 }; // position de la bougie, puis intensité
  uMap: { value: THREE.Texture | null }; // paroi déroulée
};

export const plaUniforms = (): PlaUniforms => ({
  uCut: { value: 1e6 },
  uIris: { value: 0 },
  uNight: { value: 0 },
  uTint: { value: new THREE.Color() },
  uFlame: { value: new THREE.Vector4(0, 26, 0, 1) },
  uMap: { value: null },
});

const VERT_HEAD = /* glsl */ `
varying vec3 vPla;
varying vec3 vPlaN;
varying vec3 vPlaUp;
varying vec3 vPlaDiag;
varying vec3 vPlaEye;
`;

const FRAG_HEAD = /* glsl */ `
varying vec3 vPla;
varying vec3 vPlaN;
varying vec3 vPlaUp;
varying vec3 vPlaDiag;
varying vec3 vPlaEye;
uniform float uCut;
uniform float uIris;
#ifdef GLOW
uniform float uNight;
uniform vec3 uTint;
uniform vec4 uFlame;
uniform sampler2D uMap;
#endif
float plaNoise(float x) {
  float i = floor(x), f = fract(x);
  f = f * f * (3. - 2. * f);
  return mix(fract(sin(i * 91.7) * 4375.5), fract(sin((i + 1.) * 91.7) * 4375.5), f);
}
`;

// Relief des couches, puis variations de brillance d'une couche à l'autre.
const FRAG_NORMAL = /* glsl */ `
{
  float layer = vPla.AXIS / 0.42;
  float seen = clamp(1.5 - fwidth(layer) * 2.4, 0., 1.);
  float wall = 1. - abs(normalize(vPlaN).AXIS);
  float ripple = cos(6.2831853 * layer) * seen * smoothstep(.12, .5, wall);
  normal = normalize(normal + vPlaUp * ripple * .11);
  float pass = (vPla.FLAT1 + vPla.FLAT2) * .7071 / .46;
  float seenTop = clamp(1.5 - fwidth(pass) * 2.4, 0., 1.);
  normal = normalize(normal + vPlaDiag * cos(6.2831853 * pass) * seenTop * .07 * smoothstep(.8, .97, 1. - wall));
  float sheen = plaNoise(vPla.AXIS * 1.7) * .6 + plaNoise(vPla.AXIS * .33) * .4;
  roughnessFactor = clamp(roughnessFactor + (sheen - .5) * .1 * wall, .2, 1.);
  float ndv = saturate(dot(normal, normalize(vViewPosition)));
  vec3 iris = .5 + .5 * cos(6.2831853 * (ndv * .95 + vPla.y * .006 + vec3(.0, .33, .67)));
  diffuseColor.rgb = mix(diffuseColor.rgb, iris * iris * .9 + .06, uIris);
}
`;

const FRAG_GLOW = /* glsl */ `
#ifdef GLOW
{
  float rad = length(vPla.xz);
  vec3 toFlame = uFlame.xyz - vPla;
  float d2 = dot(toFlame, toFlame);
  vec3 flame = vec3(1., .66, .34) * uFlame.w * uNight;
  // Faces éclairées en direct : intérieur du photophore et tranches des découpes.
  float direct = max(dot(normalize(vPlaN), toFlame / sqrt(d2)), 0.) * 1500. / d2;
  vec3 lit = flame * (direct * 1.6 + .18) * mix(vec3(1.), uTint, GLOW_INNER);
  // Peau extérieure : ce qui traverse, plus ou moins filtré par la paroi colorée.
  if (rad > 39.9 && abs(vPlaN.y) < .5) {
    vec2 uv = vec2(atan(vPla.x, vPla.z) / 6.2831853 + .5, vPla.y / 100.);
    float cover = 0.;
    for (int i = 0; i < 9; i++) {
      float a = float(i) * 2.399963, r = sqrt(float(i) / 9.) * .55;
      cover += texture2D(uMap, uv + vec2(cos(a) * r / 245., sin(a) * r / 100.)).r;
    }
    cover /= 9.;
    float dy = vPla.y - uFlame.y;
    float reach = .2 + .95 * pow(1300. / (1300. + dy * dy), 1.5);
    vec3 filtered = mix(uTint, vec3(1.), .06) * .34;
    float grain = 1. - .07 * cos(6.2831853 * vPla.y / .42) * clamp(1.5 - fwidth(vPla.y / .42) * 2.4, 0., 1.);
    lit = flame * reach * grain * mix(vec3(1.9, 1.75, 1.5) * (.55 + .45 / max(reach, .3) * .5), filtered, cover) * smoothstep(0., 5., vPla.y);
  }
  totalEmissiveRadiance += lit;
}
#endif
`;

// Pendant l'impression : l'intérieur montre le remplissage, à la hauteur de la buse.
const FRAG_CAP = /* glsl */ `
#ifdef PRINTING
if (!gl_FrontFacing) {
  vec3 dir = vPla - vPlaEye;
  vec3 hit = vPlaEye + dir * ((uCut - vPlaEye.AXIS) / dir.AXIS);
  vec2 q = vec2(hit.FLAT1 + hit.FLAT2, hit.FLAT1 - hit.FLAT2) * .7071;
  vec2 g = abs(fract(q / 5.) - .5) * 5.;
  vec2 w = fwidth(q);
  float line = max(1. - smoothstep(.3, .3 + w.x * 1.5, g.x), 1. - smoothstep(.3, .3 + w.y * 1.5, g.y));
  outgoingLight = diffuseColor.rgb * mix(.34, .95, line);
}
#endif
`;

export type PlaKind = { axis: "y" | "z"; glow?: "skin" | "inner"; printing?: boolean };

export function pla(color: THREE.ColorRepresentation, u: PlaUniforms, { axis, glow, printing }: PlaKind) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0, side: printing ? THREE.DoubleSide : THREE.FrontSide });
  const flat = axis === "y" ? ["x", "z"] : ["x", "y"];
  const swap = (s: string) => s.replace(/AXIS/g, axis).replace(/FLAT1/g, flat[0]).replace(/FLAT2/g, flat[1]).replace(/GLOW_INNER/g, glow === "inner" ? "1." : "0.");
  if (glow) m.defines = { ...m.defines, GLOW: "" };
  if (printing) m.defines = { ...m.defines, PRINTING: "" };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${VERT_HEAD}`).replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
vPla = position;
vPlaN = normal;
vPlaUp = normalize(normalMatrix * vec3(${axis === "y" ? "0., 1., 0." : "0., 0., 1."}));
vPlaDiag = normalize(normalMatrix * vec3(${axis === "y" ? "1., 0., 1." : "1., 1., 0."}));
vPlaEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz;`,
    );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\n${swap(FRAG_HEAD)}`)
      .replace("#include <clipping_planes_fragment>", swap("if (vPla.AXIS > uCut) discard;"))
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${swap(FRAG_NORMAL)}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${swap(FRAG_GLOW)}`)
      .replace("#include <opaque_fragment>", `${swap(FRAG_CAP)}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `pla-${axis}-${glow ?? ""}-${printing ? 1 : 0}`;
  return m;
}
