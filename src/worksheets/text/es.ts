import type { WorksheetText } from './type.ts'

const text: WorksheetText = {
  ui: {
    pdf: 'Descargar PDF', pdfWorking: 'Creando el PDF…', print: 'Imprimir', pages: '({n} páginas)', page: 'Página {i} de {n}', prev: 'Página anterior', next: 'Página siguiente', preview: 'Vista previa de la ficha, página {i} de {n}',
    loading: 'Cargando las letras…', failed: 'No se han podido cargar las letras.', retry: 'Reintentar',
    size: 'Altura de la mayúscula', style: 'Letras para repasar', dashed: 'Discontinuas', gray: 'Gris claro', empty: 'Líneas vacías', trace: 'Filas para repasar', fill: 'Llenar la página', blank: 'Filas vacías', repeat: 'Máximo de copias por fila', asMany: 'Las que quepan',
    lines: 'Líneas guía', full: 'Superior, media y base', base: 'Solo la línea base', none: 'Ninguna', paper: 'Papel', letter: 'Carta (Letter)', a4: 'A4', direction: 'Orientación', portrait: 'Vertical', landscape: 'Horizontal',
    more: 'Más ajustes', example: 'Empezar con un modelo en trazo continuo', heading: 'Línea para nombre y fecha arriba (Name / Date)', each: 'Cada línea en una página nueva',
    missing: 'No están en este alfabeto y se han omitido: {chars}', skipped: 'No se ha creado página para: {names}', latin: 'Las fichas usan el alfabeto latino, con letras acentuadas.',
    privacy: 'Los nombres y textos se quedan en este navegador. No se suben, no se guardan y no aparecen en la dirección de la página.',
  },
  names: {
    input: 'Nombres', hint: 'Un nombre por línea. Cada nombre ocupa su propia página.',
    article: [
      { h: 'Toda la clase de una vez', p: ['Copia la columna de nombres de tu lista o de tu hoja de cálculo y pégala. Los números y viñetas del principio se eliminan. Cada niño recibe una página, en el orden de la lista, y todas van en un solo PDF.'] },
      { h: 'Qué hay en cada página', p: ['La primera fila empieza con el nombre en trazo continuo como modelo. Las siguientes son para repasar y las últimas quedan vacías para escribir sin ayuda. La altura de la mayúscula es la medida real en el papel. Un nombre largo se reduce o pasa a varias filas, nunca se corta.', 'Las minúsculas miden justo la mitad que las mayúsculas, así que la línea media discontinua toca la parte superior de a, e y n.'] },
      { h: 'Imprimir al tamaño correcto', p: ['Elige el papel de tu impresora e imprime al 100 % o en «Tamaño real». Para nombres en letra ligada usa el {link}generador de fichas de cursiva{/link} con la opción «Cada línea en una página nueva».'] },
    ],
    faq: [
      { q: '¿Puedo hacer fichas para toda la clase a la vez?', a: 'Sí. Pega la lista con un nombre por línea y obtendrás una página por niño en un solo PDF. No hay límite de nombres ni hace falta una cuenta.' },
      { q: '¿Se guardan los nombres de los niños?', a: 'No. Las fichas se crean en tu navegador. Los nombres no se envían a ningún servidor, no entran en las estadísticas de visitas y desaparecen al cerrar o recargar la página.' },
      { q: '¿Funcionan las tildes y la ñ?', a: 'Sí: José, Íñigo, Begoña o Núñez salen tal como los escribes. Si un carácter no existe en el alfabeto, aparece un aviso encima del botón de descarga.' },
      { q: '¿Qué tipo de letra es?', a: 'Letra de imprenta vertical de un solo trazo, parecida a la que se enseña en muchas escuelas de Estados Unidos. No copia ningún método comercial y no muestra flechas de trazado.' },
    ],
  },
  cursive: {
    input: 'Palabras, frases o letras', hint: 'Cada línea que escribas tiene sus propias filas. Los textos largos se dividen entre palabras.',
    samples: 'Ejemplos:', sentence: 'Frase', words: 'Palabras', alphabet: 'Aa–Zz',
    article: [
      { h: 'Letras unidas de verdad', p: ['En cursiva, la forma de una letra depende de la anterior. Después de b, o, v y w el enlace queda arriba y la letra siguiente empieza de otra manera. El generador elige esas formas, y hemos comprobado las 676 parejas de minúsculas para que no haya cortes.', 'Se unen a la letra siguiente las mayúsculas A, C, E, I, J, K, L, M, N, Q, R, U, X, Y y Z. Con las demás se levanta el lápiz; así es este estilo.'] },
      { h: 'De las letras a las frases', p: [['<b>Letras:</b> pulsa «Aa–Zz» o escribe una pareja, por ejemplo «Gg».', '<b>Enlaces:</b> escribe grupos cortos en líneas separadas: «oa», «br», «ve».', '<b>Palabras:</b> una por línea; las cortas se repiten en la fila.', '<b>Frases:</b> cada línea tiene modelo, fila para repasar y fila vacía.']] },
      { h: 'Tamaño y nombres', p: ['13 mm va bien para empezar y 10 mm se acerca al papel pautado normal. Imprime al 100 %. Para una página por nombre, activa «Cada línea en una página nueva» en «Más ajustes»; para letra de imprenta usa el {link}generador de nombres para repasar{/link}.'] },
    ],
    faq: [
      { q: '¿Qué estilo de cursiva es?', a: 'Cursiva escolar tradicional de Estados Unidos, inclinada y con bucles, basada en la fuente libre Playwrite US Trad. Puede ser distinta de la letra ligada que se enseña en España o en Latinoamérica, así que compara antes una página.' },
      { q: '¿Se puede escribir en español?', a: 'Sí, con tildes, ü, ñ y los signos ¿ y ¡.' },
      { q: '¿El PDF se imprime con nitidez?', a: 'Sí. Contiene trazos vectoriales, no una imagen de la página. El texto no se puede seleccionar.' },
      { q: '¿Es gratis?', a: 'Sí, sin cuenta, sin límite de páginas y sin marca de agua. Lo que escribes no se sube.' },
    ],
  },
  fonts: 'Las letras están adaptadas de Quicksand (imprenta) y Playwrite US Trad (cursiva), con licencia SIL Open Font License: <a href="/worksheet-fonts/OFL-print.txt">imprenta</a>, <a href="/worksheet-fonts/OFL-cursive.txt">cursiva</a>.',
}
export default text
