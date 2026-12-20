const EMOJIS = ['😀', '😂', '🤣', '😊', '😍', '🥰', '😎', '🤔', '😅', '😭', '😢', '😡', '🙏', '👍', '👎', '👋', '👏', '🙌', '💪', '🔥', '✨', '🎉', '❤️', '💚', '😴', '🤝', '🥲', '😬', '🤯', '🤗', '😏', '🙃', '📚', '☕', '🍕', '🎧', '⚽', '🏏', '🌧️', '🌙'];

export default function EmojiPicker({ onPick }: { onPick: (e: string) => void }) {
  return (
    <div role="menu" aria-label="Emoji" className="card absolute bottom-14 left-0 z-20 grid w-64 animate-rise grid-cols-8 gap-1 p-2">
      {EMOJIS.map((e) => (
        <button key={e} type="button" role="menuitem" onClick={() => onPick(e)} className="rounded-lg p-1 text-xl transition hover:bg-white/10">{e}</button>
      ))}
    </div>
  );
}
