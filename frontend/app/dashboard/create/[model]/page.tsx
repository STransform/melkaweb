import { notFound, redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { fetchAdminJson } from '../../../../lib/admin-stats';
import ModelForm, { FieldDefinition } from '../../ModelForm';

type Props = {
  params: Promise<{ model: string }>;
};

type SchemaResponse = {
  model?: string;
  title?: string;
  fields?: FieldDefinition[];
  formFields?: FieldDefinition[];
  csrfToken?: string;
  redirect?: string;
  single?: boolean;
};

async function getSchema(model: string): Promise<SchemaResponse | null> {
  const incoming = await headers();
  const result = await fetchAdminJson<SchemaResponse>(
    `/api/frontend/admin/${model}/?action=create`,
    incoming.get('cookie') || '',
  );
  if (result.status === 404) return null;
  if (result.status === 302 || result.status === 401 || result.status === 403) {
    redirect('/accounts/login/?next=' + encodeURIComponent(`/dashboard/create/${model}/`));
  }
  return result.data;
}

export default async function CreatePage({ params }: Props) {
  const { model } = await params;
  const data = await getSchema(model);
  if (!data) notFound();

  if (data.redirect) {
    redirect(data.redirect);
  }

  const fields = data.formFields || data.fields || [];

  return (
    <ModelForm
      key={`${model}-new`}
      model={data.model || model}
      title={data.title || model}
      fields={fields}
      csrfToken={data.csrfToken}
      single={data.single}
    />
  );
}
