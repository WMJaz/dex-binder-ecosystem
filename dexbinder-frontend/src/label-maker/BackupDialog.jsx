import { useMemo, useRef, useState } from "react";
import { AlertCircle, ChevronLeft, CircleCheck, Download, FileUp, RotateCcw, Share2 } from "lucide-react";
import { ConfirmDialog } from "./Collection";
import { TrainerAvatar, TrainerField, useTrainerField } from "./Trainer";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { canSend, readBackup, saveToDevice, when } from "./backup";

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const describe = ({ labels, cards, binders, decks }) => [plural(labels, "label"), plural(cards, "card"), plural(binders, "binder"), ...(decks ? [plural(decks, "deck")] : [])].join(" · ");

// The steps for using the backup on another device
function OtherDevice({ sent }) {
  return (
    <div className="space-y-1.5 text-sm">
      <p className="font-semibold">To use your collection on another device:</p>
      <ol className="list-decimal space-y-1 pl-5 text-muted-foreground">
        {!sent && <li>Send this file to it: by email, Messenger, Google Drive, or a cable.</li>}
        <li>On that device, open Dex-Binder App, open the menu (☰) and tap <b className="text-foreground">Backup</b>.</li>
        <li>Tap <b className="text-foreground">Choose backup file</b> and pick this file (it may end in .json or .txt).</li>
      </ol>
    </div>
  );
}

// trainer: the Trainer name. A backup needs one first (it goes inside the file); restoring does not.
export default function BackupDialog({ summary, info, unsaved, remind, hasData, trainer, onTrainer, makeFile, onSaved, onRestore, onClose }) {
  const [done, setDone] = useState(null); // { how: "saved" | "sent", name }
  const [sendError, setSendError] = useState("");
  // Restoring: once a file is picked, only the restore part shows, until Cancel
  const [restoring, setRestoring] = useState(false);
  const [backup, setBackup] = useState(null);
  const [replacing, setReplacing] = useState(false); // "Replace it with the backup" asks first (V 1.12.0) // the backup file chosen to restore
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const input = useRef(null);
  // Can this browser send a file with the share menu? (Checked with a small plain-text file, the kind Send uses)
  const sendable = useMemo(() => canSend(new File(["{}"], "dex-binder-backup.txt", { type: "text/plain" })), []);

  const nameField = useTrainerField("");
  // name: a Trainer name saved just now (the app's own copy is only updated on the next draw)
  const save = (name) => {
    setSendError("");
    const file = makeFile(false, name);
    saveToDevice(file);
    onSaved(file);
    setDone({ how: "saved", name: file.name });
  };

  // navigator.share must run straight from the tap (no waiting before it), or the browser refuses it
  const send = async () => {
    setSendError("");
    const file = makeFile(true);
    try {
      await navigator.share({ files: [file] });
      onSaved(file);
      setDone({ how: "sent", name: file.name });
    } catch (e) {
      if (e?.name === "AbortError") return; // closed the share menu: nothing went wrong
      setSendError(`Sending didn't work on this browser (${e?.name || "error"}${e?.message ? `: ${e.message}` : ""}). Use “Save backup file” instead, then send the file yourself.`);
    }
  };

  const pick = () => input.current?.click();

  // Closing the file picker without a file changes nothing
  const choose = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // so the same file can be picked again
    if (!file) return;
    setRestoring(true);
    setFileName(file.name);
    setError("");
    setBackup(null);
    setReading(true);
    try {
      setBackup(await readBackup(file));
    } catch (err) {
      setError(err.message);
    } finally {
      setReading(false);
    }
  };

  const cancel = () => {
    setRestoring(false);
    setBackup(null);
    setError("");
    setFileName("");
  };

  const incoming = backup && {
    labels: backup.labels.length,
    cards: backup.collection.cards.reduce((n, c) => n + c.qty, 0),
    binders: backup.collection.binders.length,
    decks: backup.decks.length,
  };

  const fileInput = <input ref={input} type="file" accept=".json,application/json,.txt,text/plain" className="hidden" onChange={choose} />;

  // ---- Restore view: only the chosen file and what to do with it
  if (restoring) {
    return (
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent onOpenAutoFocus={(e) => e.preventDefault()} className="max-h-[92dvh] gap-4 overflow-y-auto p-4 sm:p-6">
          {fileInput}
          <div className="space-y-1.5 pr-6">
            <DialogTitle className="text-lg font-extrabold">Restore from a backup</DialogTitle>
            <DialogDescription className="break-all">{fileName}</DialogDescription>
          </div>

          {reading && <p className="text-sm text-muted-foreground" role="status">Reading the file…</p>}

          {error && (
            <div className="space-y-3">
              <p className="rounded-lg border border-destructive/40 p-3 text-sm text-destructive" role="alert">{error}</p>
              <Button variant="outline" className="h-12 w-full text-base font-bold" onClick={pick}>
                <FileUp /> Choose another file
              </Button>
            </div>
          )}

          {backup && (
            <div className="space-y-3">
              <div className="rounded-lg bg-muted p-3 text-sm">
                <p className="font-semibold">{backup.savedAt ? `Backup from ${when(backup.savedAt)}` : "Backup file"}</p>
                <p className="text-muted-foreground">{describe(incoming)}</p>
                {backup.trainer && (
                  <p className="mt-2 flex items-center gap-2 border-t pt-2">
                    <TrainerAvatar name={backup.trainer} className="size-7 text-xs" />
                    <span>
                      Trainer: <b>{backup.trainer}</b>
                      {trainer && trainer !== backup.trainer && hasData && <span className="block text-xs text-muted-foreground">Replace takes this name. Add keeps {trainer}.</span>}
                    </span>
                  </p>
                )}
                {backup.unsafe > 0 && <p className="mt-2 border-t pt-2 font-semibold" data-unsafe>Some links weren’t safe, so they were left out.</p>}
              </div>
              {hasData ? (
                <>
                  <p className="text-sm">
                    This device already has {describe(summary)}. What should happen to it?
                  </p>
                  <Button variant="destructive" className="h-auto min-h-12 w-full flex-col gap-0 py-2 font-bold whitespace-normal" onClick={() => setReplacing(true)}>
                    Replace it with the backup
                    <span className="text-xs font-normal opacity-90">Everything on this device is swapped for the backup</span>
                  </Button>
                  <Button variant="secondary" className="h-auto min-h-12 w-full flex-col gap-0 py-2 font-bold whitespace-normal" onClick={() => onRestore(backup, "merge")}>
                    Add the backup to it
                    <span className="text-xs font-normal text-muted-foreground">Cards on both keep the higher count. Binders with the same name are joined.</span>
                  </Button>
                  <p className="text-center text-xs text-muted-foreground">You can undo right after.</p>
                  {replacing && (
                    <ConfirmDialog
                      title="Replace everything on this device?"
                      action="Replace"
                      icon={<RotateCcw />}
                      onClose={() => setReplacing(false)}
                      onConfirm={() => (setReplacing(false), onRestore(backup, "replace"))}
                    >
                      {`This device's ${describe(summary)} are swapped for the backup's ${describe(incoming)}. You can undo it right after.`}
                    </ConfirmDialog>
                  )}
                </>
              ) : (
                <Button className="h-12 w-full text-base font-bold" onClick={() => onRestore(backup, "replace")}>
                  Restore this backup
                </Button>
              )}
            </div>
          )}

          <Button variant="outline" className="h-12 w-full text-base" onClick={cancel}>
            <ChevronLeft /> Cancel
          </Button>
        </DialogContent>
      </Dialog>
    );
  }

  // ---- No Trainer name yet: it comes first, since it goes inside the backup. Restoring needs no name
  // (a backup brings its own).
  if (!trainer) {
    const saveName = () => {
      const name = nameField.check();
      if (!name) return;
      onTrainer(name);
      save(name);
    };
    return (
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent onOpenAutoFocus={(e) => e.preventDefault()} className="max-h-[92dvh] gap-4 overflow-y-auto p-4 sm:p-6">
          {fileInput}
          <div className="flex justify-center pt-1">
            <TrainerAvatar name={nameField.value} className="size-14 text-xl" />
          </div>
          <div className="space-y-1.5 text-center">
            <DialogTitle className="text-lg font-extrabold">Add your Trainer name first</DialogTitle>
            <DialogDescription>Your backup carries your name, so the cards and binders on another device show up as yours.</DialogDescription>
          </div>
          <TrainerField field={nameField} onEnter={saveName} />
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" className="h-12" onClick={onClose}>
              Cancel
            </Button>
            <Button className="h-12 font-bold" onClick={saveName}>
              Save &amp; back up
            </Button>
          </div>
          <div className="border-t pt-3 text-center text-sm text-muted-foreground">
            Restoring a backup from another device?{" "}
            <button type="button" onClick={pick} className="font-semibold text-primary underline-offset-2 hover:underline">
              Choose backup file
            </button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  // ---- Start view: save or send a backup, or pick one to restore
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()} className="max-h-[92dvh] gap-5 overflow-y-auto p-4 sm:p-6">
        {fileInput}
        <div className="space-y-1.5 pr-6">
          <DialogTitle className="text-lg font-extrabold">Backup</DialogTitle>
          <DialogDescription>
            Your labels and collection are saved only in this browser. A backup file keeps them safe, and lets you move them to another device.
          </DialogDescription>
        </div>

        {/* Not backed up: said here, at the top, and with a red dot on Backup in the menu */}
        {remind && !done && (
          <p className="-mt-2 flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm" role="status">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
            {info ? `Your collection changed since your last backup (${when(info.at)}).` : "Your collection isn't backed up yet. Save a backup so you don't lose it."}
          </p>
        )}

        <section className="space-y-3">
          <div className="rounded-lg bg-muted p-3 text-sm">
            <p className="font-semibold">On this device: {describe(summary)}</p>
            <p className="text-muted-foreground">
              {info ? `Last backup: ${when(info.at)}${unsaved ? " · changed since then" : " · up to date"}` : "Never backed up"}
            </p>
          </div>

          {done ? (
            <div className="space-y-3 rounded-lg border border-primary/40 p-3">
              <p className="flex items-start gap-2 font-bold">
                <CircleCheck className="mt-0.5 size-5 shrink-0 text-primary" />
                {done.how === "saved" ? "Backup saved on this device" : "Backup sent"}
              </p>
              <p className="text-sm break-all text-muted-foreground">
                File: <b className="text-foreground">{done.name}</b>
              </p>
              {done.how === "saved" && (
                <p className="text-sm text-muted-foreground">
                  Look for it in your <b className="text-foreground">Downloads</b> folder. On iPhone: <b className="text-foreground">Files app › Downloads</b>. Keep it somewhere safe, like Google Drive.
                </p>
              )}
              <OtherDevice sent={done.how === "sent"} />
              {done.how === "saved" && sendable && (
                <Button variant="secondary" className="h-11 w-full font-bold" onClick={send}>
                  <Share2 /> Send it to another device now
                </Button>
              )}
            </div>
          ) : (
            <div className="grid gap-2">
              <Button className="h-12 text-base font-bold" onClick={() => save()}>
                <Download /> Save backup file
              </Button>
              {sendable && (
                <Button variant="secondary" className="h-12 text-base font-bold" onClick={send}>
                  <Share2 /> Send to another device
                </Button>
              )}
            </div>
          )}
          {sendError && <p className="text-sm text-destructive" role="alert">{sendError}</p>}
        </section>

        <section className="space-y-3 border-t pt-4">
          <div>
            <h3 className="font-bold">Restore from a backup</h3>
            <p className="text-sm text-muted-foreground">Got a backup file from another device? Choose it here.</p>
          </div>
          <Button variant="outline" className="h-12 w-full text-base font-bold" onClick={pick}>
            <FileUp /> Choose backup file
          </Button>
        </section>
      </DialogContent>
    </Dialog>
  );
}
