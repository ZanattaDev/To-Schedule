"use client";

import { useActionState } from "react";
import { lookupInvite, requestJoin } from "../../actions/company";
import { getSegment } from "@/lib/segments";
import { Field, FormMessage, Input, SubmitButton } from "@/components/ui";

export function JoinForm() {
  const [state, action] = useActionState(lookupInvite, null);
  const found = state?.values?.companyName;

  if (found) {
    const segment = getSegment(state.values!.segment);
    return (
      <form action={requestJoin} className="space-y-4">
        <input type="hidden" name="code" value={state.values!.code} />
        <div className="rounded-xl border border-zinc-200 p-4">
          <p className="text-xs uppercase tracking-wide text-zinc-500">
            {segment.emoji} {segment.label}
          </p>
          <p className="mt-1 text-lg font-semibold text-zinc-900">{found}</p>
        </div>
        <p className="text-sm text-zinc-600">
          Vamos enviar um pedido de acesso. O responsável precisa aprovar antes de você entrar.
        </p>
        <SubmitButton className="w-full">Pedir para entrar</SubmitButton>
      </form>
    );
  }

  return (
    <form action={action} className="space-y-4">
      <FormMessage error={state?.error} />
      <Field label="Código de convite">
        <Input
          name="code"
          required
          maxLength={6}
          defaultValue={state?.values?.code}
          placeholder="EX: K7M2QP"
          className="text-center font-mono text-lg uppercase tracking-[0.3em]"
        />
      </Field>
      <SubmitButton className="w-full">Buscar empresa</SubmitButton>
    </form>
  );
}
