import { useEffect, useMemo, useState, type FormEvent } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Search, Gamepad2, Bookmark, Headphones, X } from "lucide-react";
import { Link } from "react-router-dom";
import "./StrimmerBiblePage.css";

const BOOKS = [
["Genesis",50],["Exodus",40],["Leviticus",27],["Numbers",36],["Deuteronomy",34],["Joshua",24],["Judges",21],["Ruth",4],["1 Samuel",31],["2 Samuel",24],["1 Kings",22],["2 Kings",25],["1 Chronicles",29],["2 Chronicles",36],["Ezra",10],["Nehemiah",13],["Esther",10],["Job",42],["Psalms",150],["Proverbs",31],["Ecclesiastes",12],["Song of Solomon",8],["Isaiah",66],["Jeremiah",52],["Lamentations",5],["Ezekiel",48],["Daniel",12],["Hosea",14],["Joel",3],["Amos",9],["Obadiah",1],["Jonah",4],["Micah",7],["Nahum",3],["Habakkuk",3],["Zephaniah",3],["Haggai",2],["Zechariah",14],["Malachi",4],["Matthew",28],["Mark",16],["Luke",24],["John",21],["Acts",28],["Romans",16],["1 Corinthians",16],["2 Corinthians",13],["Galatians",6],["Ephesians",6],["Philippians",4],["Colossians",4],["1 Thessalonians",5],["2 Thessalonians",3],["1 Timothy",6],["2 Timothy",4],["Titus",3],["Philemon",1],["Hebrews",13],["James",5],["1 Peter",5],["2 Peter",3],["1 John",5],["2 John",1],["3 John",1],["Jude",1],["Revelation",22]
] as const;

type Verse = { verse: number; text: string };
export function StrimmerBiblePage() {
  const [book, setBook] = useState("Genesis");
  const [chapter, setChapter] = useState(1);
  const [verses, setVerses] = useState<Verse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResult, setSearchResult] = useState("");
  const chapters = BOOKS.find((item) => item[0] === book)?.[1] || 1;
  const visibleBooks = useMemo(() => BOOKS.filter((item) => item[0].toLowerCase().includes(search.toLowerCase())), [search]);

  useEffect(() => {
    let active = true;
    setLoading(true); setError(""); setSearchResult("");
    fetch("https://bible-api.com/" + encodeURIComponent(book + " " + chapter) + "?translation=kjv")
      .then(async (response) => { if (!response.ok) throw new Error("The Bible text service is unavailable right now."); return response.json(); })
      .then((data) => { if (active) setVerses((data.verses || []).map((item: any) => ({ verse: Number(item.verse), text: String(item.text || "").trim() }))); })
      .catch((cause) => { if (active) { setVerses([]); setError(cause instanceof Error ? cause.message : "Could not load this chapter."); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [book, chapter]);

  async function searchVerse(event: FormEvent) {
    event.preventDefault(); if (!search.trim()) return;
    setSearching(true); setSearchResult(""); setError("");
    try {
      const response = await fetch("https://bible-api.com/" + encodeURIComponent(search.trim()) + "?translation=kjv");
      const data = await response.json();
      if (!response.ok || data.error) throw new Error(data.error || "Verse not found. Try a reference such as John 3:16.");
      setSearchResult((data.reference || search) + "\n" + (data.text || ""));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Search failed."); }
    finally { setSearching(false); }
  }

  return <main className="bible-page">
    <header className="bible-header"><div className="bible-mark"><BookOpen size={27}/></div><div><span>THE WORD · STRIMMER</span><h1>Strimmer Bible</h1><p>Read, reflect and grow in the Word.</p></div><Link to="/games" className="bible-games-link"><Gamepad2 size={17}/> Bible Quiz</Link></header>
    <form className="bible-search" onSubmit={searchVerse}><Search size={18}/><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Find a verse e.g. John 3:16" aria-label="Search Bible verse"/><button type="submit" disabled={searching}>{searching ? "Searching…" : "Search"}</button></form>
    {searchResult && <div className="bible-search-result"><button type="button" onClick={() => setSearchResult("")} aria-label="Close search result"><X size={16}/></button><strong>{searchResult.split("\n")[0]}</strong><p>{searchResult.split("\n").slice(1).join("\n")}</p></div>}
    <div className="bible-reader-layout">
      <aside className="bible-book-list"><h2>Books of the Bible <small>66 books</small></h2><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Find a book"/><div>{visibleBooks.map(([name]) => <button type="button" key={name} className={book === name ? "active" : ""} onClick={() => { setBook(name); setChapter(1); }}>{name}</button>)}</div></aside>
      <section className="bible-reading">
        <div className="bible-reading-top"><div><span>AUTHORIZED KING JAMES VERSION</span><h2>{book} {chapter}</h2></div><div className="bible-chapter-controls"><button type="button" disabled={chapter <= 1} onClick={() => setChapter((value) => value - 1)} aria-label="Previous chapter"><ChevronLeft size={18}/></button><select value={chapter} onChange={(e) => setChapter(Number(e.target.value))} aria-label="Choose chapter">{Array.from({ length: chapters }, (_, index) => <option key={index + 1} value={index + 1}>Chapter {index + 1}</option>)}</select><button type="button" disabled={chapter >= chapters} onClick={() => setChapter((value) => value + 1)} aria-label="Next chapter"><ChevronRight size={18}/></button></div></div>
        {loading ? <p className="bible-state">Opening Scripture…</p> : error ? <p className="bible-state error">{error}</p> : <div className="bible-verses">{verses.map((verse) => <p key={verse.verse}><sup>{verse.verse}</sup>{verse.text}</p>)}</div>}
        <footer className="bible-reader-footer"><span>King James Version · Public domain text</span><span>{verses.length} verses</span></footer>
      </section>
    </div>
    <p className="bible-source-note">Bible text is retrieved chapter-by-chapter from a public-domain KJV text service. An internet connection is required to load chapters.</p>
  </main>;
}
