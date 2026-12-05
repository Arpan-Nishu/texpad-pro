export function getWordAnalysis(text: string) {
  // LaTeX-aware cleaning: remove commands and common punctuation
  const cleanText = text
    .replace(/\\[a-zA-Z]+(\[[^\]]*\])?(\{[^}]*\})?/g, ' ') // remove LaTeX commands
    .replace(/[^\w\s]/gi, ' ')
    .toLowerCase();
    
  const words = cleanText.split(/\s+/).filter(w => w.length > 2); // filter short words
  
  const wordCount = words.length;
  const charCount = text.length;
  
  const freq: Record<string, number> = {};
  words.forEach(w => {
    freq[w] = (freq[w] || 0) + 1;
  });
  
  const topWords = Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, value]) => ({ name, value }));
    
  return {
    wordCount,
    charCount,
    topWords
  };
}
