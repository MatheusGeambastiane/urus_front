"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { DashboardShell } from "@/src/features/dashboard/components/DashboardShell";
import { useAuth } from "@/src/features/shared/hooks/useAuth";
import { getApiErrorMessage } from "@/src/features/shared/utils/api-errors";
import { appointmentsEndpointBase } from "@/src/features/appointments/services/endpoints";
import { prepareCutPhoto } from "@/src/features/appointments/utils/prepareCutPhoto";
import { env } from "@/lib/env";

type CutType = { id: number; name: string };
type CutPhoto = { id: number; image: string; created_at: string };
type CutDetails = {
  cut_type: number | null;
  cut_type_name: string | null;
  cut_details: string;
  photos: CutPhoto[];
};

const normalize = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").trim();

export function AppointmentCutPage({ id }: { id: string }) {
  const router = useRouter();
  const { accessToken, fetchWithAuth, profilePic, userRole } = useAuth();
  const appointmentId = Number(id);
  const [types, setTypes] = useState<CutType[]>([]);
  const [search, setSearch] = useState("");
  const [selectedTypeId, setSelectedTypeId] = useState<number | null>(null);
  const [details, setDetails] = useState("");
  const [photos, setPhotos] = useState<CutPhoto[]>([]);
  const [newPhotos, setNewPhotos] = useState<File[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [addingType, setAddingType] = useState(false);
  const [deletingPhotoId, setDeletingPhotoId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const matches = useMemo(
    () => types.filter((type) => normalize(type.name).includes(normalize(search))),
    [types, search],
  );
  const exactMatch = types.some((type) => normalize(type.name) === normalize(search));
  const cutTypesEndpoint = `${env.apiBaseUrl}/dashboard/cut-types/`;
  const cutDetailsEndpoint = `${appointmentsEndpointBase}${appointmentId}/cut-details/`;

  useEffect(() => {
    if (!accessToken || !Number.isInteger(appointmentId) || appointmentId <= 0) return;
    const controller = new AbortController();
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const headers = { Authorization: `Bearer ${accessToken}` };
        const [typesResponse, detailsResponse] = await Promise.all([
          fetchWithAuth(cutTypesEndpoint, { headers, signal: controller.signal }),
          fetchWithAuth(cutDetailsEndpoint, { headers, signal: controller.signal }),
        ]);
        if (!typesResponse.ok || !detailsResponse.ok) throw new Error("Não foi possível carregar os detalhes do corte.");
        const loadedTypes = (await typesResponse.json()) as CutType[];
        const loadedDetails = (await detailsResponse.json()) as CutDetails;
        if (controller.signal.aborted) return;
        setTypes(loadedTypes);
        setSelectedTypeId(loadedDetails.cut_type);
        setDetails(loadedDetails.cut_details ?? "");
        setPhotos(loadedDetails.photos ?? []);
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Falha ao carregar os detalhes do corte.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void load();
    return () => controller.abort();
  }, [accessToken, appointmentId, cutDetailsEndpoint, cutTypesEndpoint, fetchWithAuth]);

  const addType = async () => {
    const name = search.trim().replace(/\s+/g, " ");
    if (!name || exactMatch || !accessToken) return;
    setAddingType(true);
    setError(null);
    try {
      const response = await fetchWithAuth(cutTypesEndpoint, {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (!response.ok) throw new Error(getApiErrorMessage(await response.json(), "Não foi possível adicionar o tipo de corte."));
      const created = (await response.json()) as CutType;
      setTypes((current) => [...current, created]);
      setSelectedTypeId(created.id);
      setSearch("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Falha ao adicionar o tipo de corte.");
    } finally {
      setAddingType(false);
    }
  };

  const deletePhoto = async (photoId: number) => {
    if (!accessToken) return;
    setDeletingPhotoId(photoId);
    setError(null);
    try {
      const response = await fetchWithAuth(`${appointmentsEndpointBase}${appointmentId}/cut-photos/${photoId}/`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) throw new Error("Não foi possível remover a foto.");
      setPhotos((current) => current.filter((photo) => photo.id !== photoId));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Falha ao remover a foto.");
    } finally {
      setDeletingPhotoId(null);
    }
  };

  const save = async () => {
    if (!accessToken) return;
    setSaving(true);
    setError(null);
    try {
      const preparedPhotos = await Promise.all(newPhotos.map(prepareCutPhoto));
      const response = await fetchWithAuth(cutDetailsEndpoint, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ cut_type: selectedTypeId, cut_details: details }),
      });
      if (!response.ok) throw new Error(getApiErrorMessage(await response.json(), "Não foi possível salvar os detalhes do corte."));
      if (preparedPhotos.length) {
        const body = new FormData();
        preparedPhotos.forEach((photo) => body.append("images", photo));
        const upload = await fetchWithAuth(`${appointmentsEndpointBase}${appointmentId}/cut-photos/`, {
          method: "POST",
          headers: { Authorization: `Bearer ${accessToken}` },
          body,
        });
        if (!upload.ok) throw new Error(getApiErrorMessage(await upload.json(), "Não foi possível enviar as fotos."));
      }
      router.push(`/dashboard/agenda/${appointmentId}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Falha ao salvar os detalhes do corte.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell activeTab="agenda" profilePic={profilePic} userRole={userRole}>
      <main className="mx-auto max-w-3xl space-y-5 pb-24 text-white">
        <header className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-white/40">Agendamento #{id}</p>
            <h1 className="mt-1 text-2xl font-semibold">Detalhes do corte</h1>
          </div>
          <button type="button" onClick={() => router.push(`/dashboard/agenda/${id}`)} className="rounded-2xl border border-white/15 px-4 py-2 text-sm text-white/80">Voltar</button>
        </header>

        {loading ? <p className="rounded-3xl bg-[#0b0b0b] p-5 text-sm text-white/60">Carregando...</p> : (
          <div className="space-y-5">
            <section className="space-y-3 rounded-3xl border border-white/10 bg-[#0b0b0b] p-5">
              <label htmlFor="cut-type-search" className="block text-sm font-semibold">Tipo de corte</label>
              <div className="flex gap-2">
                <input id="cut-type-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Escreva o tipo de corte" className="min-w-0 flex-1 rounded-2xl border border-white/15 bg-white/[0.05] px-4 py-3 text-sm text-white outline-none focus:border-white/50" />
                {search.trim() && matches.length === 0 && !exactMatch ? <button type="button" onClick={addType} disabled={addingType} aria-label={`Adicionar tipo ${search.trim()}`} className="rounded-2xl bg-white px-4 text-lg font-bold text-black disabled:opacity-50">+</button> : null}
              </div>
              <div className="max-h-48 space-y-2 overflow-y-auto" role="listbox" aria-label="Tipos de corte">
                {matches.map((type) => <button key={type.id} type="button" role="option" aria-selected={selectedTypeId === type.id} onClick={() => { setSelectedTypeId(type.id); setSearch(""); }} className={`block w-full rounded-xl px-4 py-2 text-left text-sm ${selectedTypeId === type.id ? "bg-white text-black" : "bg-white/[0.05] text-white/80 hover:bg-white/[0.1]"}`}>{type.name}</button>)}
                {!matches.length ? <p className="text-sm text-white/50">Nenhum tipo encontrado. Use + para cadastrar.</p> : null}
              </div>
              {selectedTypeId ? <p className="text-xs text-white/50">Selecionado: {types.find((type) => type.id === selectedTypeId)?.name}</p> : null}
            </section>

            <section className="space-y-3 rounded-3xl border border-white/10 bg-[#0b0b0b] p-5">
              <label htmlFor="cut-details" className="block text-sm font-semibold">Detalhes do corte</label>
              <textarea id="cut-details" value={details} onChange={(event) => setDetails(event.target.value)} rows={5} placeholder="Descreva o corte, preferências e acabamento" className="w-full rounded-2xl border border-white/15 bg-white/[0.05] px-4 py-3 text-sm text-white outline-none focus:border-white/50" />
            </section>

            <section className="space-y-3 rounded-3xl border border-white/10 bg-[#0b0b0b] p-5">
              <label htmlFor="cut-photos" className="block text-sm font-semibold">Fotos do corte</label>
              <input id="cut-photos" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" multiple disabled={saving} onChange={(event) => setNewPhotos((current) => [...current, ...Array.from(event.target.files ?? [])])} className="block w-full text-sm text-white/70 file:mr-3 file:rounded-xl file:border-0 file:bg-white file:px-4 file:py-2 file:font-semibold file:text-black disabled:opacity-50" />
              <p className="text-xs text-white/45">JPG, PNG, WebP ou HEIC. Fotos acima de 5 MB ou 20 megapixels são otimizadas no navegador quando o formato é compatível. Fotos HEIC são convertidas para JPG no envio.</p>
              {newPhotos.map((photo, index) => <div key={`${photo.name}-${index}`} className="flex items-center gap-3 rounded-xl bg-white/[0.05] px-3 py-2 text-sm"><span className="min-w-0 flex-1 truncate">{photo.name}</span><button type="button" onClick={() => setNewPhotos((current) => current.filter((_, position) => position !== index))} className="text-red-300">Remover</button></div>)}
              {photos.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{photos.map((photo) => <div key={photo.id} className="rounded-2xl bg-white/[0.05] p-2"><a href={photo.image} target="_blank" rel="noreferrer" className="block"><Image src={photo.image} alt={`Foto do corte ${photo.id}`} width={240} height={160} unoptimized className="h-32 w-full rounded-xl object-cover" /></a><button type="button" onClick={() => void deletePhoto(photo.id)} disabled={deletingPhotoId === photo.id} className="mt-2 text-xs text-red-300 disabled:opacity-50">Remover foto</button></div>)}</div> : null}
            </section>

            {error ? <p role="alert" className="rounded-2xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-200">{error}</p> : null}
            <button type="button" onClick={() => void save()} disabled={saving || addingType} className="w-full rounded-2xl bg-white px-5 py-3 text-sm font-semibold text-black disabled:opacity-50">{saving ? "Preparando fotos e salvando..." : "Salvar detalhes do corte"}</button>
          </div>
        )}
      </main>
    </DashboardShell>
  );
}
