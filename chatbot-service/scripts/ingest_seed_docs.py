"""One-off ingestion: push rag/seed_knowledge.py's documents into the real
Pinecone index, using the exact same chunk -> embed -> upsert steps as
rag/pipeline.py's RAGIngestionPipeline.ingest_uploaded_file(), just without
the UploadFile parsing step since this content is already plain text.

Re-running this is safe and idempotent: each doc's chunk ids are deterministic
(f"{doc_id}_c{idx}"), so Pinecone upserts overwrite the same vectors rather
than duplicating them -- re-run after editing a doc's content in
seed_knowledge.py to push the update.

Usage (from inside a chatbot-service container/venv, so it has network
access to ml-inference-service and the real PINECONE_API_KEY):
    python3 scripts/ingest_seed_docs.py <category>       # e.g. app_howto, breed_guide
    python3 scripts/ingest_seed_docs.py --all            # every category in SEED_DOCUMENTS
"""

import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from rag.chunker import chunk_text
from rag.embedder import embedder
from rag.seed_knowledge import SEED_DOCUMENTS
from rag.store import store_manager


def main() -> None:
    if len(sys.argv) < 2:
        print(__doc__)
        return
    category_arg = sys.argv[1]

    if category_arg == "--all":
        docs = list(SEED_DOCUMENTS)
    else:
        docs = [d for d in SEED_DOCUMENTS if d.get("category") == category_arg]
    if not docs:
        print(f"No documents found for category {category_arg!r} in seed_knowledge.py -- nothing to do.")
        return

    print(f"Pinecone active: {store_manager.pinecone_active}")
    if not store_manager.pinecone_active:
        print("WARNING: Pinecone is not configured/reachable here -- this would only "
              "populate the in-memory fallback, not the real index. Aborting.")
        return

    total_chunks = 0
    for doc in docs:
        chunks = chunk_text(doc["content"], chunk_size=600, overlap=60)
        vectors = embedder.embed_chunks(chunks)

        records = []
        for idx, (chunk, vector) in enumerate(zip(chunks, vectors)):
            records.append({
                "id": f"{doc['id']}_c{idx}",
                "values": vector,
                "metadata": {
                    "doc_id": doc["id"],
                    "title": doc["title"],
                    "category": doc["category"],
                    "content": chunk,
                    "chunk_index": idx,
                },
            })

        store_manager.upsert_vectors(records)
        total_chunks += len(records)
        print(f"Upserted {doc['id']!r} ({doc['title']}): {len(records)} chunk(s)")

    print(f"Done -- {len(docs)} document(s), {total_chunks} chunk(s) total.")


if __name__ == "__main__":
    main()
