import { and, eq } from "drizzle-orm";
import { getAuth } from "@clerk/express";
import { SyncShopStateBody, SyncShopStateResponse } from "@workspace/api-zod";
import {
  EMPTY_POS_STATE,
  hasShopData,
  mergePosStates,
  type PosState,
} from "@workspace/api-zod";
import { db, shopStatesTable, shopSyncOperationsTable } from "@workspace/db";
import { Router, type IRouter, type RequestHandler } from "express";

const router: IRouter = Router();

const requireShopUser: RequestHandler = (req, res, next) => {
  const userId = getAuth(req).userId;
  if (!userId) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  res.locals.userId = userId;
  next();
};

router.get("/shop/state", requireShopUser, async (req, res): Promise<void> => {
  const ownerId = res.locals.userId as string;
  const [row] = await db
    .select({
      revision: shopStatesTable.revision,
      state: shopStatesTable.state,
    })
    .from(shopStatesTable)
    .where(eq(shopStatesTable.ownerId, ownerId))
    .limit(1);

  res.json(
    SyncShopStateResponse.parse({
      revision: row?.revision ?? 0,
      state: row?.state ?? EMPTY_POS_STATE,
      conflicts: [],
    }),
  );
});

router.post("/shop/sync", requireShopUser, async (req, res): Promise<void> => {
  const parsed = SyncShopStateBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const ownerId = res.locals.userId as string;
  const { operationId, baseState, state, importIfEmpty } = parsed.data;
  const incomingState = JSON.parse(JSON.stringify(state)) as PosState;
  const incomingBaseState = JSON.parse(JSON.stringify(baseState)) as PosState;

  const response = await db.transaction(async (tx) => {
    await tx
      .insert(shopStatesTable)
      .values({ ownerId, revision: 0, state: EMPTY_POS_STATE })
      .onConflictDoNothing();

    const [current] = await tx
      .select()
      .from(shopStatesTable)
      .where(eq(shopStatesTable.ownerId, ownerId))
      .for("update");

    const [previousOperation] = await tx
      .select({ revision: shopSyncOperationsTable.revision })
      .from(shopSyncOperationsTable)
      .where(
        and(
          eq(shopSyncOperationsTable.ownerId, ownerId),
          eq(shopSyncOperationsTable.operationId, operationId),
        ),
      )
      .limit(1);

    if (previousOperation) {
      return {
        revision: current.revision,
        state: current.state,
        conflicts: [],
      };
    }

    let merged: { state: PosState; conflicts: string[] };
    if (
      importIfEmpty &&
      current.revision === 0 &&
      !hasShopData(current.state)
    ) {
      merged = { state: incomingState, conflicts: [] };
    } else {
      merged = mergePosStates(
        incomingBaseState,
        incomingState,
        current.state,
      );
    }

    const revision = current.revision + 1;
    await tx
      .update(shopStatesTable)
      .set({ state: merged.state, revision, updatedAt: new Date() })
      .where(eq(shopStatesTable.ownerId, ownerId));
    await tx.insert(shopSyncOperationsTable).values({
      ownerId,
      operationId,
      revision,
    });

    return { revision, state: merged.state, conflicts: merged.conflicts };
  });

  res.json(SyncShopStateResponse.parse(response));
});

export default router;
