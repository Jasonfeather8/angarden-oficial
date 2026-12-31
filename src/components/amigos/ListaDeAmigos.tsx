import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeftRight, Link2, MessageCircle, User, UserMinus, Users, X } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/Skeleton';
import { ToolbarButton } from '@/components/ui/ToolbarButton';
import { ROUTES } from '@/routes/paths';
import type { Amigo } from '@/types/social';
import type { EstadoAmigos } from './useAmigos';

interface ListaDeAmigosProps {
  estado: EstadoAmigos;
}

function RetratoAmigo({ amigo }: { amigo: Amigo }) {
  return amigo.avatarUrl ? (
    <img src={amigo.avatarUrl} alt={`Retrato de ${amigo.nome}`} className="h-12 w-12 shrink-0 rounded-xs border border-[#5a4225] object-cover" />
  ) : (
    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xs border border-[#5a4225] bg-[#1f150e] text-[#8c6b41]" aria-hidden="true">
      <User size={19} />
    </span>
  );
}

export const ListaDeAmigos: React.FC<ListaDeAmigosProps> = ({ estado }) => {
  const [amigoConfirmando, setAmigoConfirmando] = useState<string | null>(null);
  const amigos = estado.amigos.data ?? [];
  const navigate = useNavigate();

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="titulo-meus-amigos" className="font-cinzel text-xs font-bold uppercase tracking-[0.18em] text-[#d1a85a]">
          Meus amigos ({amigos.length})
        </h3>
        <ToolbarButton icon={<Link2 size={14} />} variant="primary" disabled={estado.acaoEmAndamento !== null} onClick={() => void estado.gerarConvite()}>
          Convidar por link
        </ToolbarButton>
      </div>

      {estado.linkDoConvite && (
        <div className="space-y-2 rounded-xs border border-[#5a4225] bg-[#120d09] p-3">
          <div className="flex flex-wrap gap-2">
            <label className="sr-only" htmlFor="link-convite-amizade">Link do convite de amizade</label>
            <input
              id="link-convite-amizade"
              type="url"
              readOnly
              value={estado.linkDoConvite}
              className="min-w-0 flex-1 rounded-xs border border-[#3a2c1d] bg-[#0e0a07] px-3 py-2 font-serif text-xs text-[#e6ddc5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1a85a]"
            />
            <ToolbarButton icon={<Link2 size={14} />} onClick={() => void estado.copiarLink()}>
              Copiar
            </ToolbarButton>
          </div>
          {estado.mensagemConvite && <p role="status" className="font-serif text-xs text-[#c5a059]">{estado.mensagemConvite}</p>}
        </div>
      )}

      {estado.amigos.isLoading ? (
        <LoadingState variant="cards" label="Carregando seus amigos…" />
      ) : estado.amigos.error ? (
        <ErrorState description={estado.amigos.error} onRetry={estado.amigos.reload} />
      ) : amigos.length === 0 ? (
        <EmptyState
          title="Você ainda não tem amigos"
          description="Use a busca de jogadores ou convide alguém por link para começar sua companhia."
          variant="plano"
          icon={<Users className="h-7 w-7" />}
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {amigos.map((amigo) => {
            const confirmando = amigoConfirmando === amigo.userId;
            return (
              <li key={amigo.userId} className="rounded-xs border border-[#3a2c1d] bg-[#120d09]/80 p-3">
                <div className="flex min-w-0 items-center gap-3">
                  <RetratoAmigo amigo={amigo} />
                  <div className="min-w-0">
                    <h4 className="truncate font-cinzel text-sm font-bold text-[#f2dfa8]">{amigo.nome}</h4>
                    <span className="mt-1 inline-flex max-w-full truncate rounded-xs border border-[#8c6b41]/70 bg-[#2a1d10]/80 px-2 py-0.5 font-cinzel text-[9px] uppercase tracking-wider text-[#d4af37]">{amigo.cliente}</span>
                  </div>
                </div>

                {amigo.whatsapp && (
                  <p className="mt-3">
                    <a
                      href={`https://wa.me/${amigo.whatsapp.replace(/\D/g, '')}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 font-serif text-xs text-[#c5a059] underline decoration-[#5a4225] underline-offset-2 hover:text-[#f2dfa8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1a85a]"
                    >
                      <MessageCircle size={14} aria-hidden="true" />
                      {amigo.whatsapp}
                    </a>
                  </p>
                )}

                <div className="mt-3">
                  <h5 className="mb-2 font-cinzel text-[9px] font-bold uppercase tracking-[0.14em] text-[#a88d61]">Personagens</h5>
                  {amigo.personagens.length ? (
                    <ul className="flex flex-wrap gap-2">
                      {amigo.personagens.map((personagem) => (
                        <li key={personagem.id} className="inline-flex items-center gap-2 rounded-xs border border-[#3a2c1d] bg-[#1b120b] px-2 py-1">
                          {personagem.imagemUrl && <img src={personagem.imagemUrl} alt={`Retrato de ${personagem.nome}`} className="h-7 w-7 rounded-xs border border-[#5a4225] object-cover" />}
                          <span className="font-serif text-xs text-[#e6ddc5]">{personagem.nome}</span>
                          <span className="font-cinzel text-[9px] text-[#a88d61]">Nível {personagem.nivel}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="font-serif text-xs text-[#8f795e]">Sem personagens</p>
                  )}
                </div>

                {amigo.mesasComuns.length > 0 && (
                  <div className="mt-3">
                    <h5 className="mb-2 font-cinzel text-[9px] font-bold uppercase tracking-[0.14em] text-[#a88d61]">Mesas em comum</h5>
                    <ul className="flex flex-wrap gap-2">
                      {amigo.mesasComuns.map((mesa) => (
                        <li key={mesa.id} className="rounded-xs border border-[#3a2c1d] bg-[#1b120b] px-2 py-1 font-serif text-xs text-[#c6a66d]">{mesa.nome}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  {amigo.personagens.length > 0 && (
                    <ToolbarButton
                      icon={<ArrowLeftRight size={14} />}
                      variant="primary"
                      onClick={() => navigate(`${ROUTES.mercado}?area=trocas&amigo=${encodeURIComponent(amigo.userId)}`)}
                    >
                      Negociar
                    </ToolbarButton>
                  )}
                  {confirmando ? (
                    <>
                      <ToolbarButton icon={<UserMinus size={14} />} variant="primary" disabled={estado.acaoEmAndamento !== null} onClick={() => void estado.desfazer(amigo.userId)}>
                        Confirmar?
                      </ToolbarButton>
                      <ToolbarButton icon={<X size={14} />} onClick={() => setAmigoConfirmando(null)}>
                        Cancelar
                      </ToolbarButton>
                    </>
                  ) : (
                    <ToolbarButton icon={<UserMinus size={14} />} disabled={estado.acaoEmAndamento !== null} onClick={() => setAmigoConfirmando(amigo.userId)}>
                      Desfazer amizade
                    </ToolbarButton>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default ListaDeAmigos;
