import { getDatabase } from '@/database/connection';
import { CategoryRepository } from '@/database/repositories/categoryRepository';
import { useFinanceStore } from '@/store/useFinanceStore';

import type { DatabaseResult } from '@/types/database';
import type {
  Category,
  TransactionType,
} from '@/types/finance';

function unwrap<T>(result: DatabaseResult<T>): T {
  if (!result.success) {
    throw new Error(result.error.message);
  }

  return result.data;
}

export async function loadCategories(): Promise<Category[]> {
  const database = await getDatabase();

  const repository = new CategoryRepository(database);

  const categories = unwrap(
    await repository.getCategories({ includeArchived: true })
  );

  useFinanceStore.setState({
    categories: categories.filter(
      item => !item.is_archived
    ),
  });

  return categories;
}

export async function saveCategory(
  input: {
    name: string;
    type: TransactionType;
    color: string;
  },
  existing?: Category
) {
  const database = await getDatabase();
  const repository = new CategoryRepository(database);

  if (existing) {
    unwrap(await repository.updateCategory(existing.id, {
      name: input.name,
      color: input.color,
    }));

    return;
  }

  unwrap(await repository.createCategory({
    name: input.name,
    type: input.type,
    color: input.color,
    icon: input.type === 'income'
      ? 'cash-outline'
      : 'restaurant-outline',
    is_default: false,
    is_archived: false,
  }));
}

export async function changeCategoryArchive(
  id: string,
  archived: boolean
) {
  const database = await getDatabase();

  const repository = new CategoryRepository(database);

  if (archived) {
    unwrap(await repository.archiveCategory(id));
  } else {
    unwrap(await repository.restoreCategory(id));
  }
}

export async function removeCategory(id: string) {
  const database = await getDatabase();

  unwrap(
    await new CategoryRepository(database).deleteCategory(id)
  );
}
