// Historical releases predate the scanner exclusions. Apply them on every import,
// including cached public links and the original dated Markdown.
const excluded = /\b(?:swiss[\s-]*tph|swiss[\s-]+tropical[\s-]+(?:and[\s-]+)?public[\s-]+health(?:[\s-]+institute)?|study[\s-]+with[\s-]+us|teaching|courses?(?![\s-]+of\b)|training(?![\s-]+(?:data|datasets?|sets?|models?)\b)|tutorials?|master[\s-]*class(?:es)?|(?:summer|winter)[\s-]+school|learning[\s-]+series|(?:cme|cpd)[\s-]+credits?|continuing[\s-]+(?:medical|professional)[\s-]+education|e[\s-]*learning|lectures?)\b/i;

export function inScope({ title, publisher, url }) {
  return ![title, publisher, url].some(value => excluded.test(value));
}

export function feedUrl(tag) {
  if (!/^radar-\d{8}[a-zA-Z0-9._-]*$/.test(tag)) throw new Error('Invalid Radar release tag');
  return `https://raw.githubusercontent.com/ManuelaRunge/weekly-radar/${tag}/output/public.json`;
}

// Retry temporary network and server failures only. Schema errors remain fatal.
export async function requestRadar(fetcher, url, timeout, headers) {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetcher(url, { headers, signal: AbortSignal.timeout(timeout) });
      if (attempt === 2 || ![408, 500, 502, 503, 504].includes(response.status)) return response;
      await response.body?.cancel();
    } catch (error) {
      if (attempt === 2 || !(error instanceof TypeError || error.name === 'TimeoutError')) throw error;
    }
    await new Promise(resolve => setTimeout(resolve, 500 * 4 ** attempt));
  }
}
