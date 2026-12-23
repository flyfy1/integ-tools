// Everything the calculator page says, one file per language. {name} marks a value filled in at run time.
// `article` and `faq` strings may contain HTML (links, <b>); `ui` strings are plain text.
export type VramText = {
  ui: {
    mode: string; run: string; fit: string
    hardware: string; pc: string; mac: string; enter: string; card: string; workstation: string; count: string; unified: string; share: string; gbField: string
    model: string; other: string; yourModel: string
    params: string; layers: string; heads: string; headSize: string; maxCtx: string; auto: string; tableOnGpu: string
    context: string; lowest: string; quant: string; cache: string; kv: { f16: string; q8_0: string; q4_0: string }; bits: string; defaultMark: string
    copyLink: string; copied: string; useBar: string
    word: { room: string; tight: string; no: string }
    answer: string; gpuMem: string; macName: string; macUsable: string; together: string
    keyRoom: string; keyRoomCard: string
    hRoom: string; hTight: string; hNo: string; noneRoom: string; tightHint: string; none: string
    tableIn: string; ctxLimited: string; native: string; at: string; moe: string; levels: string
    needs: string; askParams: string; askParamsHint: string
    weights: string; kvCache: string; overhead: string
    howFixed: string; howFile: string; howFormula: string; perToken: string; state: string; howOverhead: string
    noteCtx: string; tableCounted: string; tableNot: string
    where: string; cardN: string; caption: string; level: string; total: string; source: string; mirror: string
    groups: { full: string; window: string; layers: string; heads: string; latent: string; indexer: string; passes: string; values: string }
    paste: { label: string; optional: string; read: string; est: string; noEst: string; badJson: string; badConfig: string; unmodelled: string; unknown: string; windowUnclear: string }
  }
  article: {
    title: string; intro: string
    weightsH: string; weights: string; weightsFormula: string; weights2: string; bpw: string
    kvH: string; kvFormula: string; kv: string; kvWindow: string; kvLatent: string; kvLinear: string
    overheadH: string; overhead: string
    macH: string; mac: string; macCaption: string; macHead: [string, string, string, string]; log: string; oldMac: string
    offH: string; off: string; off2: string
    fileSummary: string; fileCaption: string; fileHead: [string, string, string, string]
    logCaption: string; logHead: [string, string, string, string]; logWhat: string; slots: string
    notH: string; not: string
    sourcesH: string; sourcesSummary: string; sourcesCaption: string; sourcesHead: [string, string, string, string, string]; native: string; mirror: string; readOn: string; cards: string
  }
  faq: { q: string; a: string }[]
}
