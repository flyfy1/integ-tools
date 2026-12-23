import type { WorksheetText } from './type.ts'

const text: WorksheetText = {
  ui: {
    pdf: 'Download PDF', pdfWorking: 'Making the PDF…', print: 'Print', pages: '({n} pages)', page: 'Page {i} of {n}', prev: 'Previous page', next: 'Next page', preview: 'Worksheet preview, page {i} of {n}',
    loading: 'Loading the letters…', failed: 'The letters did not load.', retry: 'Try again',
    size: 'Capital height', style: 'Letters to trace', dashed: 'Dashed', gray: 'Light gray', empty: 'Empty lines', trace: 'Rows to trace', fill: 'Fill the page', blank: 'Empty rows', repeat: 'Most copies in a row', asMany: 'As many as fit',
    lines: 'Guide lines', full: 'Top, middle and base', base: 'Baseline only', none: 'None', paper: 'Paper', letter: 'US Letter', a4: 'A4', direction: 'Page direction', portrait: 'Portrait', landscape: 'Landscape',
    more: 'More settings', example: 'Start with a solid example', heading: 'Name and date line at the top', each: 'Start each line on a new page',
    missing: 'Not in this alphabet, so left out: {chars}', skipped: 'No page was made for: {names}', latin: 'The worksheets use the Latin alphabet, including accented letters.',
    privacy: 'Names and text stay in this browser. They are not uploaded, saved or put in the page address.',
  },
  names: {
    input: 'Names', hint: 'One name per line. Each name gets its own page.',
    article: [
      { h: 'A whole class in one go', p: ['Copy the name column from your class list or spreadsheet and paste it. Numbers and bullets at the start of a line are removed. Each child gets one page, in the order of the list, and all pages are in one PDF. The arrows under the preview let you check each page before printing.'] },
      { h: 'What is on each page', p: ['The first row starts with a solid name to look at. The rows below are dashed or light gray for tracing, and the last rows are empty so the child can try alone. The capital height is a real measurement on paper: 19 mm is ¾ inch. A long name is made smaller to fit the line. A name of several words goes onto more rows if it would become too small.', 'In these letters the lowercase body is exactly half the height of a capital, so the dashed middle line touches the top of a, e and n, and tall letters reach the top line. Names such as Zoë, José, Łukasz, Nguyễn, O’Brien and Anne-Marie work as typed.'] },
      { h: 'Choosing settings for a child', p: [['<b>First tries:</b> 25 mm capitals, dashed, landscape. Fewer and larger letters are easier to follow.', '<b>Tracing goes well:</b> switch to light gray, or use fewer rows to trace and more empty rows.', '<b>Knows the first name:</b> type first and last name on the same line.', '<b>Name strip or desk label:</b> landscape, one row to trace and no empty rows.']] },
      { h: 'Printing at the right size', p: ['Set the paper to Letter or A4 to match your printer, and print at 100% or “Actual size”. “Fit to page” makes the letters a little smaller. Black-and-white printing is fine: the guide lines come out as thin gray lines, lighter than the letters.', 'For names in joined handwriting use the {link}cursive worksheet generator{/link} and switch on “Start each line on a new page” under “More settings”.'] },
    ],
    faq: [
      { q: 'Can I make name tracing sheets for my whole class at once?', a: 'Yes. Paste the list with one name per line. You get one page per child in a single PDF or a single print job. There is no limit on the number of names and no account.' },
      { q: 'Are the children’s names stored anywhere?', a: 'No. The sheets are made in your browser. Names are not sent to a server, not included in visit statistics and not kept after you close or reload the page. The PDF is saved only where your browser saves downloads.' },
      { q: 'Should a child trace the name in capitals or lowercase?', a: 'Many preschools and kindergartens teach a capital first letter followed by lowercase, because that is how the child will see the name on labels and books. If your school starts with all capitals, type the name in capitals. The sheet uses exactly what you type.' },
      { q: 'What letter style is it?', a: 'Upright print letters made of single strokes, with a round one-story a, a straight l and a capital I with bars. It is close to the ball-and-stick style used in many US schools, but it is not a copy of Zaner-Bloser, D’Nealian or another published program, and it does not show stroke arrows.' },
      { q: 'Why is a letter missing?', a: 'The alphabet covers Latin letters with accents, including Vietnamese. It has no Chinese, Arabic, Cyrillic, Devanagari or emoji. When you type something it cannot write, a message above the download button lists those characters.' },
      { q: 'Can I reuse one page?', a: 'Put the page in a plastic sleeve or laminate it and use a dry-erase marker. Light gray letters work well for this, because the marker covers them completely.' },
    ],
  },
  cursive: {
    input: 'Words, sentences or letters', hint: 'Each line you type becomes its own set of rows. Long text wraps between words.',
    samples: 'Examples:', sentence: 'Sentence', words: 'Words', alphabet: 'Aa–Zz',
    article: [
      { h: 'Letters that really join', p: ['In cursive, the shape of a letter depends on its neighbor. After b, o, v and w the joining stroke stays high, so the next letter starts differently: compare the r in “bring” with the r in “art”. The generator picks those forms for you, and we checked all 676 pairs of lowercase letters for a gap in the stroke.', 'These capitals join the next letter: A, C, E, I, J, K, L, M, N, Q, R, U, X, Y and Z. The others (B, D, F, G, H, O, P, S, T, V and W) end away from it in this style, so the pen is lifted. That is how the style is written, not a fault in the sheet.'] },
      { h: 'From single letters to sentences', p: [['<b>Letters:</b> choose “Aa–Zz”, or type one pair such as “Gg” to fill rows with it.', '<b>Joins:</b> type short groups on separate lines, for example “oa”, “br”, “ve” and “wh”. High joins need the most practice.', '<b>Words:</b> put one spelling word on each line. A short word is repeated across the row.', '<b>Sentences:</b> each line of the sentence gets an example, a row to trace and an empty row for copying.']] },
      { h: 'Sizes and lines', p: ['The capital height is measured on paper. 13 mm (½ inch) suits children who are starting cursive, and 10 mm (⅜ inch) is a step toward normal lined paper. Lowercase letters are half that height and reach the dashed middle line. Loops go down half a capital below the baseline, and the next row starts below them.', 'Print at 100% or “Actual size” on the paper you selected, because “Fit to page” changes the size.'] },
      { h: 'Names in cursive', p: ['Type one name per line and switch on “Start each line on a new page” under “More settings”. For print letters use the {link}name tracing generator{/link}.'] },
    ],
    faq: [
      { q: 'Which cursive style does it use?', a: 'A traditional American school style with loops and slanted letters. The letter shapes come from the open-source font Playwrite US Trad by TypeTogether, redrawn as single strokes for tracing. It is similar to what many US schools teach, but details such as the capital G or Q can differ from your program, so compare one page with your alphabet chart.' },
      { q: 'Can I print the whole cursive alphabet?', a: 'Yes. Press “Aa–Zz” for all 26 pairs. For one letter per page, type each pair on its own line and switch on “Start each line on a new page” under “More settings”.' },
      { q: 'Is the PDF sharp when I print it?', a: 'Yes. The PDF contains pen strokes, not a picture of the page, so letters and dashes are sharp at any printer resolution. The text in it cannot be selected or searched.' },
      { q: 'Are my texts uploaded?', a: 'No. The sheets are made in your browser. What you type is not sent to a server, not included in visit statistics and not kept after you close or reload the page.' },
      { q: 'Is it free, and can I use the sheets in class?', a: 'Yes. There is no account, no page limit and no watermark. You can print and copy the sheets for your classes.' },
      { q: 'Can I write in other languages?', a: 'Languages with Latin letters work, for example Spanish, French, German, Polish and Vietnamese, including their accents. Other scripts are not included, and a message lists any character that was left out. The style stays American, so it may not match the cursive taught in your country.' },
    ],
  },
  fonts: 'Letter shapes are adapted from Quicksand (print) and Playwrite US Trad (cursive), both under the SIL Open Font License: <a href="/worksheet-fonts/OFL-print.txt">print</a>, <a href="/worksheet-fonts/OFL-cursive.txt">cursive</a>.',
}
export default text
