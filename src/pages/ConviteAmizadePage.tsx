import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { User } from 'lucide-react';
import { PageShell } from '@/components/PageShell';
import { GothicButton } from '@/components/GothicButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/Skeleton';
import { ROUTES } from '@/routes/paths';
import { aceitarConviteDeAmizade, verConviteDeAmizade } from '@/services/friendService';
import type { ConviteDeAmizadePreview } from '@/types/social';

export const ConviteAmizadePage: React.FC = () => {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const [preview, setPreview] = useState<ConviteDeAmizadePreview | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erroConsulta, setErroConsulta] = useState<string | null>(null);
  const [erroAceite, setErroAceite] = useState<string | null>(null);
  const [aceitando, setAceitando] = useState(false);

  const carregar = async () => {
    setCarregando(true);
    setErroConsulta(null);
    try {
      setPreview(await verConviteDeAmizade(token));
    } catch (cause) {
      setErroConsulta(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    void carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const aceitar = async () => {
    setAceitando(true);
    setErroAceite(null);
    try {
      await aceitarConviteDeAmizade(token);
      navigate(ROUTES.perfil);
    } catch (cause) {
      setErroAceite(cause instanceof Error ? cause.message : String(cause));
      setAceitando(false);
    }
  };

  return (
    <PageShell
      id="page-convite-amizade"
      variant="estreito"
      title={<h1 className="font-cinzel">Convite de amizade</h1>}
      subtitle="Uma nova companhia aguarda por você"
    >
      {carregando ? (
        <LoadingState variant="text" label="Carregando convite…" />
      ) : erroConsulta ? (
        <ErrorState description={erroConsulta} onRetry={() => void carregar()} />
      ) : !preview ? (
        <EmptyState title="Convite inválido" description="Este convite de amizade não existe ou não está mais disponível." variant="plano" icon={<User className="h-7 w-7" />} />
      ) : (
        <article className="space-y-5">
          <section className="flex items-center gap-4 rounded-xs border border-[#5a4225] bg-gradient-to-r from-[#21170e] via-[#2b1f14] to-[#17100a] p-4">
            {preview.avatarUrl ? (
              <img src={preview.avatarUrl} alt={`Retrato de ${preview.nome}`} className="h-16 w-16 shrink-0 rounded-xs border border-[#8c6b41] object-cover" />
            ) : (
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xs border border-[#8c6b41] bg-[#1b120b] text-[#a88d61]" aria-hidden="true">
                <User className="h-7 w-7" />
              </span>
            )}
            <div className="min-w-0">
              <h2 className="truncate font-cinzel text-lg font-bold text-[#f2dfa8]">{preview.nome}</h2>
              <p className="mt-1 font-serif text-sm text-[#a88d61]">{preview.cliente}</p>
            </div>
          </section>

          {preview.usado ? (
            <p className="rounded-xs border border-[#5a4225] bg-[#1b120b] p-4 font-serif text-sm text-[#c6a66d]">Este convite já foi usado.</p>
          ) : preview.expirado ? (
            <p className="rounded-xs border border-[#5a4225] bg-[#1b120b] p-4 font-serif text-sm text-[#c6a66d]">Este convite expirou.</p>
          ) : (
            <div className="space-y-4">
              {erroAceite && <p role="alert" className="font-serif text-sm text-red-300">{erroAceite}</p>}
              <GothicButton
                size="sm"
                width={240}
                height={40}
                disabled={aceitando}
                onClick={() => void aceitar()}
                className="focus-visible:ring-2 focus-visible:ring-[#d1a85a]"
              >
                {aceitando ? 'Aceitando…' : 'Aceitar amizade'}
              </GothicButton>
            </div>
          )}
        </article>
      )}
    </PageShell>
  );
};

export default ConviteAmizadePage;
