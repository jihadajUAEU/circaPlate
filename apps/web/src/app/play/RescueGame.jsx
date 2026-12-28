"use client";

import { useEffect, useState, useRef } from "react";
import { Activity, ArrowRight, Leaf, Maximize2, X } from "lucide-react";
import { advance, begin } from "./mission";
import scenes from "./scenes.json";
import illustrations from "./illustrations.json";
import { DecisionPanel, Choice } from "./DecisionPanel";

// Statically bundled, local vector artwork only. No user input or API data
// enters the SVG. The illustration never contains the game's controls.
function Stage({id, shortcut, choose}) {
  const [enlarged, setEnlarged] = useState(false);
  const dialog = useRef(null);
  useEffect(() => {
    if (enlarged) dialog.current.showModal();
  }, [enlarged]);
  const picture = <svg className="scene-illustration" viewBox="0 76 936 748"
    aria-label={scenes[id].name} role="group"
    dangerouslySetInnerHTML={{__html: illustrations[id]}}/>;
  return <div className="rescue-stage">
    {!enlarged && picture}
    {shortcut && <Choice action={shortcut} choose={choose}/>}
    <button className="expand-scene" onClick={() => setEnlarged(true)} aria-label="Enlarge scene"><Maximize2/></button>
    {enlarged && <dialog ref={dialog} aria-label={scenes[id].name} onClose={() => setEnlarged(false)}>
      <button onClick={() => dialog.current.close()} aria-label="Close enlarged scene"><X/></button>
      {picture}
    </dialog>}
  </div>;
}

function Progress({scene}) {
  const [label, sender, message, mode] = scene.progress;
  const step = parseInt(label, 10);
  return <footer className="game-progress">
    <strong>{message && <i/>}{label}</strong>
    {message ? <div className="activity"><Activity/><b>{sender}</b><ArrowRight/>{message}</div> :
      !!step && <div className="chapters" aria-label={`Chapter ${step} of 12`}>
        {Array.from({length:12}, (_,i) => <span key={i} data-done={i<step}/>)}
      </div>}
    <span>{mode || sender}</span>
  </footer>;
}

export function RescueGame({start}) {
  const [state, setState] = useState(() => begin(start));
  const {id} = state;
  const scene = scenes[id];
  const heading = useRef(null);
  useEffect(() => {
    function restore() {
      const saved = history.state?.rescueGame;
      setState(saved && Object.hasOwn(scenes, saved.id) ? saved : begin(start));
    }
    restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [start]);
  useEffect(() => {
    document.title = scene.name + " · SaveEveryBite Agentic Rescue";
    heading.current.focus({preventScroll:true});
    window.scrollTo({top:0, behavior:"instant"});
  }, [scene]);

  function choose(to) {
    const next = advance(state, to);
    history.pushState({rescueGame:next}, "", location.href);
    setState(next);
  }

  const home = scene.actions.some(a => a.to === 1);
  return <main className="rescue-game" dir="ltr" lang="en">
    <div className="game-canvas">
      <header className="game-mast">
        <a href="/play?mode=guided" onClick={home ? e => {e.preventDefault(); choose(1);} : undefined}
          aria-label="SaveEveryBite missions"><Leaf/>SaveEveryBite</a>
        <a href="/play">AI rescue</a>
        <span>Replay</span><b>{scene.mission}</b>
      </header>
      <div className="game-layout" key={id} data-scene={id}>
        <Stage id={id} shortcut={scene.actions.find(a=>a.kind==="shortcut")} choose={choose}/>
        <DecisionPanel state={state} scene={scene} choose={choose} heading={heading}/>
      </div>
      <Progress scene={scene}/>
    </div>
  </main>;
}
