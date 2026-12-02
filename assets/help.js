// TwinStudio Help and the first-run tour: the rules that do not need the page, so they can be tested in Node.
// studio.js draws the Help window and the tour from the markup in index.html; this file only says how a search
// matches, and when the tour is shown. It never touches the page, fetches, evals or writes HTML.
(() => {
  const root = typeof window === 'object' ? window : globalThis;

  // The four tour cards, in order. Their text is in the catalogues as tour.<n>.title and tour.<n>.text.
  const tourCards = 4;
  // The tour is shown once: at startup while the setting tourSeen is not true (so a fresh install and an install
  // from before the tour both see it), and again from Settings → General → Show the tour again.
  const tourShouldShow = (preferences) => preferences?.tourSeen !== true;
  // A card number kept inside 1..tourCards.
  const tourStep = (value) => Math.min(tourCards, Math.max(1, Number.isInteger(value) ? value : 1));

  // Text made comparable for search: lower case, without accents and other combining marks (é → e, ñ → n), and for
  // Arabic without the short vowels and tatweel, with every alef form as ا, ى as ي and ة as ه. Works on the
  // current language's text, whatever it is.
  function foldText(value) {
    return String(value ?? '')
      .normalize('NFKD')
      .replace(/[̀-ًͯ-ٰٟـۖ-ۭ]/g, '')
      .replace(/[آأإٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/[đĐ]/g, 'd')
      .replace(/[ıİ]/g, 'i')
      .toLowerCase()
      .replace(/[\s ]+/g, ' ')
      .trim();
  }

  // The words of a query; an empty query means "no search".
  const queryWords = (query) => foldText(query).split(' ').filter(Boolean);

  // The ids of the questions whose question or answer contains every word of the query, in their order.
  // entries: [{ id, question, answer }] in the current language. Returns null for an empty query (show the
  // sections as usual), otherwise an array, possibly empty (show "No answers match …").
  function helpMatches(entries, query) {
    const words = queryWords(query);
    if (!words.length) return null;
    return (entries ?? []).filter(({ question, answer }) => {
      const text = foldText(question + ' ' + answer);
      return words.every((word) => text.includes(word));
    }).map(({ id }) => id);
  }

  root.TwinHelp = Object.freeze({ tourCards, tourShouldShow, tourStep, foldText, helpMatches });
})();
