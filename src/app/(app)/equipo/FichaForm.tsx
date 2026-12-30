"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Star } from "lucide-react";
import { Switch } from "@/components/Switch";
import { FormGroup, FormRow } from "@/components/FormGroup";
import { PhotoPicker } from "@/components/PhotoPicker";
import { MATERIAL_GROUPS } from "@/lib/material";
import { POSITIONS } from "./positions";
import { createPlayer, updatePlayer } from "@/actions/player";
import type {
  PlayerFichaInput,
  PlayerEditInput,
  PlayerStatus,
} from "@/lib/types";

export type FichaData = {
  firstName: string;
  lastName: string;
  nickname: string | null;
  number: number | null;
  age: number | null;
  isCaptain: boolean;
  positions: string[];
  photo: string | null;
  email: string | null;
  phone: string | null;
  status: PlayerStatus;
  materialGroup: number | null;
  callups: number;
  minutes: number;
  starts: number;
  benchCount: number;
  goalsCount: number;
};

const empty: FichaData = {
  firstName: "",
  lastName: "",
  nickname: "",
  number: null,
  age: null,
  isCaptain: false,
  positions: [],
  photo: null,
  email: "",
  phone: "",
  status: "ACTIVE",
  materialGroup: null,
  callups: 0,
  minutes: 0,
  starts: 0,
  benchCount: 0,
  goalsCount: 0,
};

const intOrNull = (s: string) => {
  const v = parseInt(s, 10);
  return Number.isFinite(v) ? v : null;
};
const int0 = (s: string) => {
  const v = parseInt(s, 10);
  return Number.isFinite(v) && v >= 0 ? v : 0;
};

export function FichaForm({
  mode,
  playerId,
  initial,
}: {
  mode: "create" | "edit";
  playerId?: string;
  initial?: FichaData;
}) {
  const router = useRouter();
  const start = initial ?? empty;

  const [firstName, setFirstName] = React.useState(start.firstName);
  const [lastName, setLastName] = React.useState(start.lastName);
  const [nickname, setNickname] = React.useState(start.nickname ?? "");
  const [number, setNumber] = React.useState(
    start.number != null ? String(start.number) : "",
  );
  const [age, setAge] = React.useState(start.age != null ? String(start.age) : "");
  const [isCaptain, setIsCaptain] = React.useState(start.isCaptain);
  const [multi, setMulti] = React.useState(start.positions.length > 1);
  const [positions, setPositions] = React.useState<string[]>(start.positions);
  const [photo, setPhoto] = React.useState<string | null>(start.photo);
  const [email, setEmail] = React.useState(start.email ?? "");
  const [phone, setPhone] = React.useState(start.phone ?? "");
  const [status, setStatus] = React.useState<PlayerStatus>(start.status);

  const [materialGroup, setMaterialGroup] = React.useState(
    start.materialGroup != null ? String(start.materialGroup) : "",
  );

  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");

  const [callups, setCallups] = React.useState(String(start.callups));
  const [minutes, setMinutes] = React.useState(String(start.minutes));
  const [starts, setStarts] = React.useState(String(start.starts));
  const [benchCount, setBenchCount] = React.useState(String(start.benchCount));
  const [goalsCount, setGoalsCount] = React.useState(String(start.goalsCount));

  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [okMsg, setOkMsg] = React.useState<string | null>(null);

  function toggleMulti(v: boolean) {
    setMulti(v);
    if (!v && positions.length > 1) setPositions(positions.slice(0, 1));
  }
  function setSingle(pos: string) {
    setPositions(pos ? [pos] : []);
  }
  function togglePos(pos: string) {
    setPositions((prev) =>
      prev.includes(pos) ? prev.filter((p) => p !== pos) : [...prev, pos],
    );
  }

  async function submit() {
    setSaving(true);
    setError(null);
    setOkMsg(null);

    if (mode === "create") {
      const payload: PlayerFichaInput = {
        firstName,
        lastName,
        nickname: nickname.trim() || null,
        number: intOrNull(number),
        age: intOrNull(age),
        isCaptain,
        positions,
        photo,
        email: email.trim() || null,
        phone: phone.trim() || null,
        materialGroup: intOrNull(materialGroup),
        username,
        password,
      };
      const res = await createPlayer(payload);
      setSaving(false);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push("/equipo");
      router.refresh();
    } else {
      const payload: PlayerEditInput = {
        firstName,
        lastName,
        nickname: nickname.trim() || null,
        number: intOrNull(number),
        age: intOrNull(age),
        isCaptain,
        positions,
        photo,
        email: email.trim() || null,
        phone: phone.trim() || null,
        status,
        materialGroup: intOrNull(materialGroup),
        callups: int0(callups),
        minutes: int0(minutes),
        starts: int0(starts),
        benchCount: int0(benchCount),
        goalsCount: int0(goalsCount),
      };
      const res = await updatePlayer(playerId!, payload);
      setSaving(false);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOkMsg("Ficha actualizada.");
      router.refresh();
    }
  }

  const statFields: [string, string, (v: string) => void][] = [
    ["Convocatorias", callups, setCallups],
    ["Minutos jugados", minutes, setMinutes],
    ["Titularidades", starts, setStarts],
    ["Suplencias", benchCount, setBenchCount],
    ["Goles", goalsCount, setGoalsCount],
  ];

  return (
    <div className="space-y-5">
      <div className="flex justify-center">
        <PhotoPicker value={photo} onChange={setPhoto} size={104} />
      </div>

      <FormGroup>
        <FormRow label="Nombre *">
          <input
            className="row-input"
            placeholder="Nombre"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
          />
        </FormRow>
        <FormRow label="Apellidos *">
          <input
            className="row-input"
            placeholder="Apellidos"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
          />
        </FormRow>
        <FormRow label="Mote">
          <input
            className="row-input"
            placeholder="Opcional"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
          />
        </FormRow>
        <FormRow label="Dorsal">
          <input
            className="row-input"
            inputMode="numeric"
            placeholder="Nº"
            value={number}
            onChange={(e) => setNumber(e.target.value)}
          />
        </FormRow>
        <FormRow label="Edad">
          <input
            className="row-input"
            inputMode="numeric"
            placeholder="Años"
            value={age}
            onChange={(e) => setAge(e.target.value)}
          />
        </FormRow>
        <FormRow label="Correo">
          <input
            className="row-input"
            type="email"
            autoCapitalize="none"
            placeholder="Para vincular su cuenta (opcional)"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </FormRow>
        <FormRow label="Teléfono">
          <input
            className="row-input"
            inputMode="tel"
            placeholder="Opcional"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </FormRow>
      </FormGroup>

      <FormGroup>
        <div className="flex items-center justify-between px-4 py-3">
          <span className="flex items-center gap-2 text-[15px] font-medium">
            <Star size={16} className="text-dorado" /> Capitán
          </span>
          <Switch checked={isCaptain} onChange={setIsCaptain} label="Capitán" />
        </div>
        <div className="flex items-center justify-between px-4 py-3">
          <span className="text-[15px] font-medium">Múltiples posiciones</span>
          <Switch
            checked={multi}
            onChange={toggleMulti}
            label="Múltiples posiciones"
          />
        </div>
      </FormGroup>

      <div className="card p-4">
        <label className="label">Posición{multi ? "es" : ""}</label>
        {!multi ? (
          <select
            className="field"
            value={positions[0] ?? ""}
            onChange={(e) => setSingle(e.target.value)}
          >
            <option value="">Sin especificar</option>
            {POSITIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        ) : (
          <div className="flex flex-wrap gap-2">
            {POSITIONS.map((p) => {
              const on = positions.includes(p);
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => togglePos(p)}
                  className={
                    "chip border transition active:scale-95 " +
                    (on
                      ? "border-marino bg-marino text-blanco"
                      : "border-gris/30 bg-blanco text-negro")
                  }
                >
                  {p}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="card p-4">
        <label className="label" htmlFor="material-group">
          Grupo de material
        </label>
        <select
          id="material-group"
          className="field"
          value={materialGroup}
          onChange={(e) => setMaterialGroup(e.target.value)}
        >
          <option value="">Sin grupo asignado</option>
          {MATERIAL_GROUPS.map((n) => (
            <option key={n} value={n}>
              Grupo {n}
            </option>
          ))}
        </select>
      </div>

      {mode === "create" && (
        <div className="card p-5">
          <p className="eyebrow mb-1">Cuenta del jugador (opcional)</p>
          <p className="mb-3 text-xs text-gris">
            Puedes guardar la ficha sin cuenta. El jugador podrá registrarse él
            mismo con su correo, o puedes crearle una cuenta ahora.
          </p>
          <div className="space-y-3">
            <FormGroup>
              <FormRow label="Usuario">
                <input
                  className="row-input"
                  autoCapitalize="none"
                  placeholder="usuario"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </FormRow>
              <FormRow label="Contraseña">
                <input
                  className="row-input"
                  placeholder="Contraseña inicial"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </FormRow>
            </FormGroup>
            <p className="text-xs text-gris">
              El jugador podrá iniciar sesión con estas credenciales. La
              contraseña no se mostrará después.
            </p>
          </div>
        </div>
      )}

      {mode === "edit" && (
        <div className="card p-5">
          <label className="label">Estado del jugador</label>
          <select
            className="field"
            value={status}
            onChange={(e) => setStatus(e.target.value as PlayerStatus)}
          >
            <option value="ACTIVE">Activo</option>
            <option value="INACTIVE">Inactivo (baja)</option>
            <option value="PENDING">Pendiente de revisión</option>
          </select>
        </div>
      )}

      {mode === "edit" && (
        <div className="card p-5">
          <p className="eyebrow mb-3">Estadísticas (manuales)</p>
          <FormGroup>
            {statFields.map(([lbl, val, set]) => (
              <FormRow key={lbl} label={lbl}>
                <input
                  className="row-input"
                  inputMode="numeric"
                  value={val}
                  onChange={(e) => set(e.target.value)}
                />
              </FormRow>
            ))}
          </FormGroup>
        </div>
      )}

      {error && (
        <p className="rounded-lg bg-amarillo/25 px-3 py-2 text-sm">{error}</p>
      )}
      {okMsg && (
        <p className="rounded-lg bg-green-100 px-3 py-2 text-sm text-green-800">
          {okMsg}
        </p>
      )}

      <div className="flex gap-2">
        <button className="btn-primary flex-1" onClick={submit} disabled={saving}>
          {saving && <Loader2 size={16} className="animate-spin" />}
          {mode === "create" ? "Crear ficha" : "Guardar cambios"}
        </button>
        <button
          className="btn-ghost"
          onClick={() => router.push("/equipo")}
          disabled={saving}
        >
          {mode === "create" ? "Cancelar" : "Volver"}
        </button>
      </div>
    </div>
  );
}
