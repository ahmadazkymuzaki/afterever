import type { Prisma } from "@prisma/client";

export type SourceFinanceModule =
  | "MAHAR"
  | "SESERAHAN"
  | "VENDOR"
  | "RING"
  | "OUTFIT";

export interface SyncModuleTransactionInput {
  workspaceId: string;
  sourceModule: SourceFinanceModule;
  sourceItemId: string;
  categorySlug: string;
  title: string;
  amount: number;
  transactionDate?: Date | null;
  paymentType?: "DP" | "INSTALLMENT" | "FULL" | "REFUND";
  paymentStatus?: "PAID" | "PENDING" | "OVERDUE";
  vendorId?: string | null;
  notes?: string | null;
  enabled: boolean;
}

/**
 * Synchronizes a cross-module purchase or payment with the main Budget ledger
 * inside a Prisma transaction. Uses the unique compound index
 * (workspaceId, sourceModule, sourceItemId) to strictly prevent duplicate rows.
 */
export async function syncModuleTransaction(
  tx: Prisma.TransactionClient,
  params: SyncModuleTransactionInput
) {
  const {
    workspaceId,
    sourceModule,
    sourceItemId,
    categorySlug,
    title,
    amount,
    transactionDate,
    paymentType = "FULL",
    paymentStatus = "PAID",
    vendorId = null,
    notes = null,
    enabled,
  } = params;

  const roundedAmount = Math.round(Number(amount) || 0);

  if (!enabled || roundedAmount <= 0) {
    await tx.transaction.deleteMany({
      where: {
        workspaceId,
        sourceModule,
        sourceItemId,
      },
    });
    return null;
  }

  let budgetCategory = await tx.budgetCategory.findUnique({
    where: {
      workspaceId_slug: {
        workspaceId,
        slug: categorySlug,
      },
    },
  });

  if (!budgetCategory) {
    budgetCategory = await tx.budgetCategory.findUnique({
      where: {
        workspaceId_slug: {
          workspaceId,
          slug: "lain-lain",
        },
      },
    });
  }

  return tx.transaction.upsert({
    where: {
      workspaceId_sourceModule_sourceItemId: {
        workspaceId,
        sourceModule,
        sourceItemId,
      },
    },
    update: {
      budgetCategoryId: budgetCategory?.id ?? null,
      title,
      amount: roundedAmount,
      transactionDate: transactionDate ?? new Date(),
      paymentType,
      paymentStatus,
      vendorId,
      notes,
    },
    create: {
      workspaceId,
      budgetCategoryId: budgetCategory?.id ?? null,
      type: "EXPENSE",
      paymentType,
      paymentStatus,
      title,
      amount: roundedAmount,
      transactionDate: transactionDate ?? new Date(),
      vendorId,
      sourceModule,
      sourceItemId,
      notes,
    },
  });
}

export async function removeModuleTransaction(
  tx: Prisma.TransactionClient,
  workspaceId: string,
  sourceModule: SourceFinanceModule,
  sourceItemId: string
) {
  await tx.transaction.deleteMany({
    where: {
      workspaceId,
      sourceModule,
      sourceItemId,
    },
  });
}
