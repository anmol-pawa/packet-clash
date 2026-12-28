"use client";
import { useState } from "react";
import { ExplainBox } from "@/components/battle/ExplainBox";
import { QuestionPanel } from "@/components/battle/QuestionPanel";
import { CODE_QUESTIONS } from "@/content/lab/codeReading";
import { grade, type Response } from "@/game/engine/questions";
import { recordReview } from "@/lib/save";

/** `/lab/code`: ten socket snippets, in order; answers feed the Leitner box. */
export function CodeSession() {
  const [i, setI] = useState(0);
  const [response, setResponse] = useState<Response>();
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  const q = CODE_QUESTIONS[i];
  const locked = response !== undefined;
  const ok = locked && grade(q, response);

  const submit = (r: Response) => {
    const correct = grade(q, r);
    recordReview(q.id, correct);
    setResponse(r);
    if (correct) setScore((n) => n + 1);
  };
  const next = () => {
    if (i + 1 >= CODE_QUESTIONS.length) setDone(true);
    else setI(i + 1);
    setResponse(undefined);
    window.scrollTo(0, 0);
  };
  const again = () => { setI(0); setScore(0); setDone(false); };

  if (done)
    return (
      <section className="pixel-box flex flex-col items-center gap-2 p-4 text-center" data-testid="code-done">
        <p className="font-pixel text-[10px] text-[#9d93d6]">CODE REVIEW RESULT</p>
        <p className="font-digits text-4xl text-white">{score}/{CODE_QUESTIONS.length}</p>
        <button type="button" className="pixel-button min-h-12 px-4 py-3 text-sm" onClick={again}>AGAIN ▶</button>
      </section>
    );

  return (
    <section className="flex min-w-0 flex-col gap-3" data-testid="code-question">
      <div className="flex items-center justify-between font-pixel text-[10px] text-[#9d93d6]">
        <span>SNIPPET {i + 1}/{CODE_QUESTIONS.length}</span>
        <span className="text-[#ffd257]">{score} RIGHT</span>
      </div>
      <p className="pixel-box p-3 text-lg leading-snug text-white sm:text-xl">{q.prompt}</p>
      <QuestionPanel key={q.id} q={q} seed={i + 1} locked={locked} response={response} info={["C · POSIX SOCKETS", locked ? (ok ? "CORRECT!" : "MISSED!") : "ANSWER!"]} onSubmit={submit} />
      {locked && (
        <>
          <ExplainBox q={q} correct={ok} />
          <button type="button" className="pixel-button min-h-12 px-4 py-3 text-sm" onClick={next}>
            {i + 1 >= CODE_QUESTIONS.length ? "FINISH ▶" : "NEXT SNIPPET ▶"}
          </button>
        </>
      )}
    </section>
  );
}
