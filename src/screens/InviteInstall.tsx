// Uitnodiging geopend in Safari op een iPhone: eerst Gymlog op het beginscherm zetten.
// (Safari en de app op het beginscherm hebben elk hun eigen geheugen; zo krijg je geen dubbel account.)
import { Copy, PlusSquare, Share } from 'lucide-react'
import { useState } from 'react'
import { Btn } from '../components/ui'
import type { Invite } from '../lib/invite'

export function InviteInstall({ invite, onContinue }: { invite: Invite; onContinue: () => void }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(invite.code)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }
  return (
    <div className="pt-safe pb-safe flex min-h-full flex-col px-5">
      <div className="bg-brand shadow-glow mt-6 rounded-3xl p-5 text-white">
        <div className="text-4xl">👋</div>
        <h1 className="mt-2 text-3xl leading-tight font-black">
          {invite.from ? `${invite.from} nodigt je uit` : 'Je bent uitgenodigd'}
          {invite.group ? ` voor ${invite.group}` : ''}
        </h1>
        <p className="mt-1 text-white/90">Train samen in Gymlog: elkaars trainingen zien, aanmoedigen en samen tillen.</p>
      </div>

      <h2 className="mt-6 text-lg font-black">Zo zet je Gymlog op je iPhone</h2>
      <ol className="mt-3 flex flex-col gap-3">
        <li className="shadow-card flex items-center gap-3 rounded-2xl bg-card p-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-acc/12 font-black text-acc">1</span>
          <span className="flex-1">
            <b>Kopieer je code</b>
            <span className="block text-sm text-mute">Dan word je straks met één tik lid.</span>
          </span>
          <Btn className="flex shrink-0 items-center gap-1.5 px-3" onClick={() => void copy()}>
            <Copy size={16} /> {copied ? 'Gekopieerd' : invite.code}
          </Btn>
        </li>
        <li className="shadow-card flex items-center gap-3 rounded-2xl bg-card p-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-acc/12 font-black text-acc">2</span>
          <span className="flex-1">
            <b>Tik op de deelknop</b> <Share size={16} className="inline align-[-2px]" />
            <span className="block text-sm text-mute">Onderaan in Safari (vierkant met pijl omhoog).</span>
          </span>
        </li>
        <li className="shadow-card flex items-center gap-3 rounded-2xl bg-card p-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-acc/12 font-black text-acc">3</span>
          <span className="flex-1">
            <b>Kies "Zet op beginscherm"</b> <PlusSquare size={16} className="inline align-[-2px]" />
            <span className="block text-sm text-mute">Scrol eventueel wat naar beneden in het menu.</span>
          </span>
        </li>
        <li className="shadow-card flex items-center gap-3 rounded-2xl bg-card p-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-acc/12 font-black text-acc">4</span>
          <span className="flex-1">
            <b>Open Gymlog via het nieuwe icoon</b>
            <span className="block text-sm text-mute">Ga naar Groep en tik op "Plak code en word lid".</span>
          </span>
        </li>
      </ol>
      <p className="mt-4 text-sm text-mute">Waarom? Alleen via het icoon werkt Gymlog offline, als echte app, en met meldingen. Gebruik Gymlog daarna altijd via het icoon.</p>
      <div className="flex-1" />
      <button type="button" className="mt-6 mb-4 min-h-11 text-sm font-semibold text-mute underline" onClick={onContinue}>
        Toch verder in Safari
      </button>
    </div>
  )
}
