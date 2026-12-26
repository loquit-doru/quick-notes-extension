"use client";

import { useState } from "react";
import { BrandMark } from "./BrandMark";

const excerpt =
  "A short review tomorrow can be more useful than reading the same paragraph twice today.";

export function ClipDemo() {
  const [saved, save] = useState(false);
  const [source, include] = useState(true);
  const [body, edit] = useState(excerpt);
  const [task, change] = useState("Try a spaced review tomorrow");
  const [done, finish] = useState(false);

  return (
    <section className="demo" aria-label="Interactive demo" id="demo">
      <div className="browser">
        <div className="bar">
          <i />
          <i />
          <i />
          <span>fieldnotes.example / study</span>
          <BrandMark size={22} />
        </div>
        <div className="paper">
          <div className="journal">
            FIELD NOTES <span>№ 07</span>
          </div>
          <div className="hills" aria-hidden="true" />
          <h2>The spacing effect</h2>
          <p>
            How often should you revisit a new idea? <mark>{excerpt}</mark>
          </p>

          {!saved && (
            <div className="miniMenu">
              <label>
                <input
                  type="checkbox"
                  checked={source}
                  onChange={(e) => include(e.target.checked)}
                />
                Keep source link
              </label>
              <button type="button" onClick={() => save(true)}>
                <BrandMark size={20} />
                Save to Quick Notes <span>↵</span>
              </button>
            </div>
          )}

          {saved && (
            <aside className="saved">
              <div className="saved-head" role="status">
                <span>Saved to Inbox</span>
                <button type="button" onClick={() => save(false)}>
                  Back
                </button>
              </div>
              <div className="saved-card">
                <h3>The spacing effect</h3>
                {source && <small>fieldnotes.example / study</small>}
                <textarea
                  aria-label="Edit sample note"
                  value={body}
                  onChange={(e) => edit(e.target.value)}
                />
                <div className="saved-task-head">
                  <span>Tasks</span>
                  <span>{done ? 1 : 0} / 1</span>
                </div>
                <div className="demoTask">
                  <input
                    aria-label="Complete sample task"
                    type="checkbox"
                    checked={done}
                    onChange={(e) => finish(e.target.checked)}
                  />
                  <input
                    aria-label="Edit sample task"
                    value={task}
                    onChange={(e) => change(e.target.value)}
                  />
                </div>
              </div>
              <button
                type="button"
                className="demo-reset"
                onClick={() => {
                  save(false);
                  edit(excerpt);
                  change("Try a spaced review tomorrow");
                  finish(false);
                  include(true);
                }}
              >
                Reset demo
              </button>
            </aside>
          )}
        </div>
      </div>
      <p className="hint">
        {saved
          ? "Edit the card or check off the task."
          : "Try it here: click Save to Quick Notes."}{" "}
        Demo changes disappear on reload.
      </p>
    </section>
  );
}
