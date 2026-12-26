/**
 * Il gioco lo sta guidando un programma? Si guarda una volta sola, all'avvio. Nelle prove automatiche si può entrare nel motore
 * (`window.permesso`, `?bot=`), ma da lì alla classifica vera non ci si arriva mai; chi gioca davvero ha la classifica e il motore chiuso.
 */
export const PROVE: boolean = navigator.webdriver === true || import.meta.env.DEV;
