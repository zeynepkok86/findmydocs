from sentence_transformers import SentenceTransformer, util

model = SentenceTransformer("sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2")

docs = {
    "derin_ogrenme": "Yapay sinir ağları katmanlardan oluşur. Geri yayılım algoritması hatayı ağırlıklara dağıtarak öğrenmeyi sağlar.",
    "bilgisayar_aglari": "OSI modeli yedi katmandan oluşur. Taşıma katmanında TCP ve UDP protokolleri çalışır.",
    "veri_madenciligi": "Veri madenciliği büyük veri kümelerinden anlamlı örüntüler çıkarma sürecidir.",
}

queries = ["yapay zeka", "internet protokolleri", "nöron", "katman"]

doc_vecs = model.encode(list(docs.values()), normalize_embeddings=True)

for q in queries:
    q_vec = model.encode(q, normalize_embeddings=True)
    sims = util.cos_sim(q_vec, doc_vecs)[0].tolist()
    print(f"\nSorgu: {q}")
    for name, s in sorted(zip(docs.keys(), sims), key=lambda x: -x[1]):
        print(f"  {s:.3f}  {name}")