/**
 * Selector de marca de agua (columna «Marca de agua» de las hojas del Sheet).
 *
 * Regla del Director: todas las FOTOGRAFÍAS del portal llevan marca de agua; los afiches y las
 * piezas que ya traen la identidad de la emisora (o los banners) no. El selector permite forzar
 * caso por caso sin tocar `Tipo de imagen`:
 *
 *   - «No»  → sin marca (afiche, banner, pieza con logos propios).
 *   - «Sí»  → con marca (forzada).
 *   - vacío o «Auto» → sí, salvo que `Tipo de imagen` sea Oficial o Promoción (afiches y piezas
 *     de una entidad o de la emisora, que ya vienen diseñados).
 */
const plano = (v) =>
  String(v ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

/** @param {string} selector valor de la celda «Marca de agua» (Auto/Sí/No, puede venir vacía)
 *  @param {string} tipoImagen valor de la celda «Tipo de imagen» (Referencia/Propia/Oficial/Promoción)
 *  @param {boolean} porDefecto lo que se hace si el selector dice «Auto» y no hay tipo que decida */
export function llevaMarcaDeAgua(selector, tipoImagen, porDefecto = true) {
  const s = plano(selector);
  if (['no', 'false', 'falso', 'sin marca', 'ninguna', '0'].includes(s)) return false;
  if (['si', 'true', 'verdadero', 'con marca', 'marca', '1'].includes(s)) return true;
  const t = plano(tipoImagen);
  if (['oficial', 'promocion'].includes(t)) return false;
  return porDefecto;
}
