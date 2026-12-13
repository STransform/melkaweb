import { notFound, redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { fetchAdminJson } from '../../../../../lib/admin-stats';
import ModelForm, { FieldDefinition } from '../../../ModelForm';

type Props = {
  params: Promise<{ model: string; id: string }>;
};

type ItemResponse = {
  model?: string;
  title?: string;
  id?: number;
  fields?: FieldDefinition[];
  formFields?: FieldDefinition[];
  csrfToken?: string;
  redirect?: string;
  single?: boolean;
};

async function getItemData(model: string, id: string): Promise<ItemResponse | null> {
  const incoming = await headers();
  const result = await fetchAdminJson<ItemResponse>(
    `/api/frontend/admin/${model}/${id}/`,
    incoming.get('cookie') || '',
  );
  if (result.status === 404) return null;
  if (result.status === 302 || result.status === 401 || result.status === 403) {
    redirect('/accounts/login/?next=' + encodeURIComponent(`/dashboard/change/${model}/${id}/`));
  }
  return result.data;
}

export default async function ChangePage({ params }: Props) {
  const { model, id } = await params;
  const data = await getItemData(model, id);
  if (!data) notFound();

  if (data.redirect) {
    redirect(data.redirect);
  }

  const fields = data.fields || data.formFields || [];

  return (
    <ModelForm
      key={`${model}-${id}`}
      model={data.model || model}
      title={data.title || model}
      id={data.id ?? Number(id)}
      fields={fields}
      csrfToken={data.csrfToken}
      single={data.single}
    />
  );
}
