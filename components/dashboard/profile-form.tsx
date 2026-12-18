"use client";

import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Landmark, Loader2, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import {
  profileSchema,
  type ProfileFormInput,
  type ProfileFormOutput,
} from "@/lib/schemas";
import { updateProfile } from "@/app/dashboard/profil/actions";

type Props = { defaultValues: ProfileFormInput };

export function ProfileForm({ defaultValues }: Props) {
  const [pending, startTransition] = useTransition();
  const form = useForm<ProfileFormInput, unknown, ProfileFormOutput>({
    resolver: zodResolver(profileSchema),
    defaultValues,
  });
  const { errors } = form.formState;

  function onSubmit(values: ProfileFormOutput) {
    startTransition(async () => {
      const result = await updateProfile(values);
      if (result.ok) toast.success("Profil tersimpan.");
      else toast.error(result.error);
    });
  }

  // Helper kecil agar setiap field tidak menulis ulang pola yang sama.
  const text = (
    name: keyof ProfileFormInput,
    label: string,
    extra: React.ComponentProps<typeof Input> = {},
    description?: string,
  ) => (
    <Field data-invalid={!!errors[name]}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <Input id={name} aria-invalid={!!errors[name]} {...extra} {...form.register(name)} />
      {description && <FieldDescription>{description}</FieldDescription>}
      <FieldError errors={[errors[name]]} />
    </Field>
  );

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="flex flex-col gap-8">
      <FieldSet>
        <FieldLegend>
          <UserRound aria-hidden className="mr-2 inline-block size-5 align-text-bottom" />
          Data diri
        </FieldLegend>
        <FieldGroup>
          {text("fullName", "Nama lengkap", { autoComplete: "name" }, "Tampil di kontrak dan halaman klien.")}
          {text("profession", "Profesi", { placeholder: "Desainer logo, ilustrator, …" })}
          {text(
            "whatsapp",
            "Nomor WhatsApp",
            { type: "tel", inputMode: "tel", autoComplete: "tel", placeholder: "0812 3456 7890" },
            "Kontak yang tercantum di kontrak.",
          )}
        </FieldGroup>
      </FieldSet>

      <FieldSet>
        <FieldLegend>
          <Landmark aria-hidden className="mr-2 inline-block size-5 align-text-bottom" />
          Rekening untuk transfer manual
        </FieldLegend>
        <FieldDescription>
          Ditampilkan ke klien hanya saat proyek menunggu pembayaran.
        </FieldDescription>
        <FieldGroup>
          {text("bankName", "Nama bank / e-wallet", { placeholder: "BCA, BRI, DANA, …" })}
          {text("bankAccountNumber", "Nomor rekening", { inputMode: "numeric" })}
          {text("bankAccountName", "Nama pemilik rekening")}
        </FieldGroup>
      </FieldSet>

      <Button type="submit" size="lg" disabled={pending} className="self-start">
        {pending && <Loader2 className="animate-spin" aria-hidden />}
        Simpan profil
      </Button>
    </form>
  );
}
