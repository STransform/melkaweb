import { redirect, notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { fetchAdminJson } from '../../../../lib/admin-stats';
import DataTable from './DataTable';

type Props = {
  params: Promise<{ model: string }>;
};

type ModelResponse = {
  model: string;
  title: string;
  fields: string[];
  items: Array<{ id: number; [key: string]: unknown }>;
  csrfToken?: string;
  redirect?: string;
};

async function getModelData(modelName: string): Promise<ModelResponse | null> {
  const incoming = await headers();
  const result = await fetchAdminJson<ModelResponse>(
    `/api/frontend/admin/${modelName}/`,
    incoming.get('cookie') || '',
  );
  if (result.status === 404) return null;
  if (result.status === 302 || result.status === 401 || result.status === 403) {
    redirect('/accounts/login/?next=' + encodeURIComponent(`/dashboard/list/${modelName}/`));
  }
  return result.data;
}

export default async function ModelListPage({ params }: Props) {
  const { model } = await params;
  const data = await getModelData(model);
  if (!data) notFound();

  if (data.redirect) {
    redirect(data.redirect);
  }

  return (
    <DataTable
      model={data.model}
      title={data.title}
      fields={data.fields}
      initialItems={data.items}
      csrfToken={data.csrfToken}
    />
  );
}
