// Leden en beheer van de groep. De maker van de groep is beheerder.
import { ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { listBans, type Ban, type GroupData } from '../lib/cloud'
import { Avatar } from './Avatar'
import { Btn, Card, cx, SectionTitle } from './ui'

export function GroupAdmin({
  data,
  busy,
  onRemove,
  onMakeAdmin,
  onRename,
  onNewCode,
  onUnban,
}: {
  data: GroupData
  busy: boolean
  onRemove: (id: string, name: string) => void
  onMakeAdmin: (id: string, name: string) => void
  onRename: (name: string) => void
  onNewCode: () => void
  onUnban: (id: string) => Promise<void>
}) {
  const admin = data.group.created_by
  const iAmAdmin = admin === data.me
  const [open, setOpen] = useState<string | null>(null)
  const [bans, setBans] = useState<Ban[] | null>(null)
  const adminName = data.members.find((m) => m.id === admin)?.name
  const sorted = [...data.members].sort((a, b) => (a.id === admin ? -1 : b.id === admin ? 1 : a.name.localeCompare(b.name)))

  return (
    <>
      <SectionTitle>Leden ({data.members.length})</SectionTitle>
      <Card className="flex flex-col gap-1 p-2">
        {sorted.map((m) => {
          const isOpen = open === m.id
          const canManage = iAmAdmin && m.id !== data.me
          return (
            <div key={m.id} className={cx('rounded-2xl', isOpen && 'bg-card2')}>
              <button
                type="button"
                disabled={!canManage}
                onClick={() => setOpen(isOpen ? null : m.id)}
                className="flex min-h-14 w-full items-center gap-3 rounded-2xl px-2 text-left disabled:opacity-100"
              >
                <Avatar p={m} size={38} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">
                    {m.name}
                    {m.id === data.me && <span className="font-normal text-mute"> (jij)</span>}
                  </span>
                  {m.id === admin && (
                    <span className="flex items-center gap-1 text-xs font-bold text-acc">
                      <ShieldCheck size={13} /> beheerder
                    </span>
                  )}
                </span>
                {canManage && <span className="text-xl text-mute">{isOpen ? '⌃' : '⋯'}</span>}
              </button>
              {isOpen && (
                <div className="flex gap-2 px-2 pb-2">
                  <Btn className="flex-1 text-sm" disabled={busy} onClick={() => onMakeAdmin(m.id, m.name)}>
                    Maak beheerder
                  </Btn>
                  <Btn variant="danger" className="flex-1 text-sm" disabled={busy} onClick={() => onRemove(m.id, m.name)}>
                    Verwijder uit groep
                  </Btn>
                </div>
              )}
            </div>
          )
        })}
      </Card>
      {!iAmAdmin && adminName && (
        <p className="mt-1 px-1 text-sm text-mute">{adminName} is beheerder: die kan leden verwijderen, de naam wijzigen en de uitnodigingscode vernieuwen.</p>
      )}

      {iAmAdmin && (
        <>
          <SectionTitle>Beheer</SectionTitle>
          <Card className="flex flex-col gap-2">
            <p className="text-sm text-mute">Jij bent beheerder. Tik op een lid om het te verwijderen of beheerder te maken.</p>
            <Btn
              disabled={busy}
              onClick={() => {
                const n = window.prompt('Nieuwe naam voor de groep', data.group.name)
                if (n && n.trim() && n.trim() !== data.group.name) onRename(n.trim())
              }}
            >
              Groepsnaam wijzigen
            </Btn>
            <Btn
              disabled={busy}
              onClick={() => window.confirm(`Nieuwe uitnodigingscode maken? De oude code (${data.group.code}) werkt daarna niet meer. Leden blijven gewoon lid.`) && onNewCode()}
            >
              Nieuwe uitnodigingscode
            </Btn>
            <Btn variant="ghost" disabled={busy} onClick={() => void listBans(data.group.id).then(setBans, () => setBans([]))}>
              Verwijderde leden bekijken
            </Btn>
            {bans && (
              <div className="flex flex-col gap-2">
                {bans.length === 0 && <p className="px-1 text-sm text-mute">Niemand verwijderd.</p>}
                {bans.map((b) => (
                  <div key={b.user_id} className="flex items-center gap-2 rounded-2xl bg-card2 p-2">
                    <Avatar p={{ id: b.user_id, name: b.name, emoji: b.emoji }} size={32} />
                    <span className="flex-1 truncate font-semibold">{b.name}</span>
                    <Btn
                      className="min-h-10 px-3 text-sm"
                      disabled={busy}
                      onClick={() => void onUnban(b.user_id).then(() => setBans((x) => x?.filter((y) => y.user_id !== b.user_id) ?? null))}
                    >
                      Terug toelaten
                    </Btn>
                  </div>
                ))}
                {bans.length > 0 && <p className="px-1 text-xs text-mute">Toegelaten personen kunnen opnieuw lid worden met de code.</p>}
              </div>
            )}
          </Card>
        </>
      )}
    </>
  )
}
