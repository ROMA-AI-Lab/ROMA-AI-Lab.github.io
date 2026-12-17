Xinyu Zhong is an incoming Master student at Southeast University (2027 Fall). She is currently a senior undergraduate majoring in Software Engineering at Central South University, ranking 21/206 with a GPA of 90.52/100. Her research spans **LLM code security**, **retrieval-augmented generation**, and **embodied memory**: she has a first-author paper accepted to **Findings of ACL 2026**, a third-author paper in **TOSEM (CCF-A)**, and a second-author paper accepted to **AAAI 2027**.

## 🔬 Research

### Learning from Failures: Error Notebook-guided Secure Code Generation (First Author, Findings of ACL 2026)

Large language models face a **security–functionality trade-off** when generating code: existing methods rely on abstract security knowledge and either leave residual vulnerabilities or sacrifice functionality for absolute security. We propose **SAFENOTE**, a self-evolving framework that turns past failures into concrete, actionable guidance.

- **Dual-notebook architecture:** a Security Error Notebook and a Function Error Notebook store security- and functionality-related failure experiences separately.
- **Contrastive guidance at inference:** beyond retrieving positive security knowledge, similar failure cases are retrieved as negative–positive contrastive examples, steering the model away from known pitfalls while preserving functional correctness.
- **Generalization to unseen CWEs:** the notebooks continuously absorb new failure cases, improving robustness to vulnerability types not seen during guidance.

Experiments on **CodeGuard+** and **LiveCodeBench** across five LLMs show that SAFENOTE substantially improves security without sacrificing functionality — e.g., on CodeGuard+ the SP@1 metric for GPT-4o-mini rises from **60.21% to 66.70%**. Published in *Findings of the Association for Computational Linguistics: ACL 2026* (July 2026, San Diego), pp. 23978–23990. [Paper](https://aclanthology.org/2026.findings-acl.1200/)

### Delving into History: Retrieve Less but Augment More on Commit Message Generation (Third Author, TOSEM)

Commit message generation (CMG) typically relies only on code changes, overlooking the rich context in commit history. We propose **HisRag**, a plug-and-play paradigm that retrieves relevant historical commit messages and augments existing CMG approaches with them. Our contribution is the multi-dimensional **human evaluation**: we designed the questionnaire, organized blind reviews by senior developers, and statistically validated the model's acceptance and effectiveness in real-world development scenarios. HisRag yields average improvements of 65% (B-NORM), 78% (BLEU), 38% (ROUGE-L), and 42% (METEOR) across CMG approaches, with human evaluations confirming gains in informativeness, conciseness, and expressiveness. Published in *ACM Transactions on Software Engineering and Methodology*, Vol. 35, No. 10 (2026), DOI 10.1145/3794857. [Paper](https://doi.org/10.1145/3794857)

### EmbodiedMemory-Bench: Benchmarking Embodied Memory for Long-Horizon Embodied Tasks (Second Author, AAAI 2027)

Long-horizon embodied agents must retain and continually update information as they observe and act, yet current agents fail to do so reliably. This work traces the failure to four memory deficiencies — weak fine-grained visual memory, unreliable dynamic world-state tracking, failure to record state revealed by interaction outcomes, and limited generalization from prior experience — and introduces **EmbodiedMemory-Bench (EMem-Bench)**, a benchmark of **2,554 interactive episodes** across four task families (passive observation, dynamic tracking, interaction failure, experience generalization) in AI2-THOR and ProcTHOR. It further presents **Embodied-Memorizer (EMem)**, an external memory system organizing experience into scene, spatial, and event memories, and **EMem-8B**, a policy trained to manage and use these memories. Accepted to **AAAI 2027**. [Project page](https://zju-omniai.github.io/Embodied-Omni/EmbodiedMemoryBench/) · [arXiv:2609.28236](https://arxiv.org/abs/2609.28236)

## 🧺 Selected Project

- **MediChat — An AIGC-based Medical Dialogue Platform** (2024–2025, core member)
  Built the skin-disease diagnosis module: transfer learning with Inception v3 on the XiangyaDerm dataset from Xiangya Hospital (543 diseases, 150,223 clinical images), delivering condition prediction together with health advice.

## 🛠 Skills

- **Programming:** Python, C/C++, Java
- **CS Fundamentals:** Data Structures, Operating Systems, Computer Networks, Computer Organization
- **Tools:** Git, Linux, MySQL, Overleaf
