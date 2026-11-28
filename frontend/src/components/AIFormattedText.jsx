export default function AIFormattedText({ children, className = '' }) {
  const lines = String(children || '').split(/\r?\n/);
  return (
    <div className={`whitespace-pre-wrap leading-relaxed ${className}`}>
      {lines.map((line, lineIndex) => (
        <span key={`${lineIndex}-${line}`}>
          {line.split(/(\*\*[^*]+\*\*)/g).map((part, partIndex) => (
            part.startsWith('**') && part.endsWith('**')
              ? <strong key={partIndex} className="font-semibold text-inherit">{part.slice(2, -2)}</strong>
              : <span key={partIndex}>{part}</span>
          ))}
          {lineIndex < lines.length - 1 && <br />}
        </span>
      ))}
    </div>
  );
}
