/**
 * Retrieval test set for SecureKB (Kubernetes docs).
 *
 * Each question has a GOLD label: a source file plus a sentence from that file that
 * answers it. A search result is a "hit" only if it comes from a gold file AND its
 * text contains the gold sentence (see gold.ts). Labeling by sentence, not chunk
 * number, keeps the labels valid when we change the chunk size.
 *
 * HOW THIS SET WAS MADE (be honest about it in interviews):
 *  - All 30 questions were written by Claude (an AI) after reading the docs, then
 *    checked by a script (validate.ts) that every gold sentence really exists.
 *  - Because the writer had seen the answer, wording may lean toward the docs.
 *    The `kind` tag marks how much each question shares words with its answer.
 *  - 20 "dev" questions are for tuning. 10 "heldout" questions must NOT be used to
 *    make choices; score them once at the end.
 */
export type Kind = "paraphrase" | "natural" | "exact";
export type Split = "dev" | "heldout";

export interface Gold {
  doc: string; // path inside the docs folder, e.g. "concepts/configuration/configmap.md"
  evidence: string; // sentence/phrase that must appear in the chunk
}
export interface Question {
  id: string;
  q: string;
  kind: Kind;
  split: Split;
  gold: Gold[]; // any one of these counts as a hit
}

const dev = (n: number): Split => (n % 3 === 0 ? "heldout" : "dev");
let n = 0;
const Q = (q: string, kind: Kind, gold: Gold[]): Question => {
  n += 1;
  return { id: `q${String(n).padStart(2, "0")}`, q, kind, split: dev(n), gold };
};
const G = (doc: string, evidence: string): Gold => ({ doc, evidence });

export const QUESTIONS: Question[] = [
  Q("A pod keeps failing to start and the wait between restarts keeps growing. What is that status called?", "paraphrase",
    [G("concepts/workloads/pods/pod-lifecycle.md", "When a pod is failing to start repeatedly")]),
  Q("How do I roll a deployment back to the previous version?", "natural",
    [G("concepts/workloads/controllers/deployment.md", "kubectl rollout undo deployment/nginx-deployment")]),
  Q("What is the largest size a ConfigMap can have?", "paraphrase",
    [G("concepts/configuration/configmap.md", "ConfigMap cannot exceed 1 MiB")]),
  Q("How can I stop a Secret from being changed after it is created?", "paraphrase",
    [G("concepts/configuration/secret.md", "Preventing changes to the data of an existing Secret")]),
  Q("What is a liveness probe used for?", "natural",
    [G("concepts/workloads/pods/probes.md", "Liveness probes determine when to restart a container")]),
  Q("Which taint effect stops new pods from being scheduled on a node?", "exact",
    [G("concepts/scheduling-eviction/taint-and-toleration.md", "taint effect `NoSchedule`")]),
  Q("After I apply a policy that blocks all outgoing traffic, my pods cannot look up names. Why?", "paraphrase",
    [G("concepts/services-networking/network-policies.md", "A default deny-all egress policy also blocks DNS traffic")]),
  Q("What happens to the stored data when a claim is released and the reclaim policy is Retain?", "natural",
    [G("concepts/storage/persistent-volumes.md", "The `Retain` reclaim policy allows for manual reclamation of the resource")]),
  Q("How do I stop a CronJob from starting a new run while the last one is still going?", "natural",
    [G("concepts/workloads/controllers/cron-jobs.md", "when using `concurrencyPolicy: Forbid`")]),
  Q("How do StatefulSet pods keep the same name and network identity after a restart?", "paraphrase",
    [G("concepts/workloads/controllers/statefulset.md", "stable network identity")]),
  Q("Do init containers have to finish before the main containers start?", "natural",
    [G("concepts/workloads/pods/init-containers.md", "Init containers always run to completion")]),
  Q("Which pod security level blocks known privilege escalations without being very strict?", "paraphrase",
    [G("concepts/security/pod-security-standards.md", "Minimally restrictive policy which prevents known privilege escalations")]),
  Q("How many times will a Job retry failed pods before giving up?", "natural",
    [G("concepts/workloads/controllers/job.md", "each pod failure is counted towards the `.spec.backoffLimit` limit")]),
  Q("What tells Kubernetes which objects depend on a parent object so they get cleaned up with it?", "paraphrase",
    [G("concepts/architecture/garbage-collection.md", "Owner references tell the control plane which objects are dependent on others")]),
  Q("Which container hook runs just before a container is stopped?", "exact",
    [G("concepts/containers/container-lifecycle-hooks.md", "This hook is called immediately before a container is terminated")]),
  Q("How do I safely take a node out of service for maintenance?", "natural",
    [G("tasks/administer-cluster/safely-drain-node.md", "You can use `kubectl drain` to safely evict all of your pods")]),
  Q("Which kind of workload runs one copy of a pod on every node?", "natural",
    [G("concepts/workloads/controllers/daemonset.md", "running a logs collection daemon on every node")]),
  Q("What happens if an Ingress does not name which controller should handle it?", "natural",
    [G("concepts/services-networking/ingress.md", "If the `ingressClassName` is omitted")]),
  Q("Which namespace is used for objects created by Kubernetes itself?", "natural",
    [G("concepts/overview/working-with-objects/namespaces.md", "The namespace for objects created by the Kubernetes system")]),
  Q("My pod will not run and seems unable to find a node. What should I look at?", "paraphrase",
    [G("tasks/debug/debug-application/debug-pods.md", "it means that it can not be scheduled onto a node")]),
  Q("How do I check that a Service is really picking up my pods?", "paraphrase",
    [G("tasks/debug/debug-application/debug-service.md", "actually being selected by the Service")]),
  Q("Which command sets up the first control-plane node?", "natural",
    [G("setup/production-environment/tools/kubeadm/create-cluster-kubeadm.md", "To initialize the control-plane node run")]),
  Q("What is the difference between adding more pods and giving each pod more CPU?", "paraphrase",
    [G("concepts/workloads/autoscaling/horizontal-pod-autoscale.md", "Horizontal scaling means that the response to increased load is to deploy more")]),
  Q("How can an admin cap the total CPU and memory a team can use in one namespace?", "natural",
    [G("concepts/policy/resource-quotas.md", "constraints that limit aggregate resource consumption per")]),
  Q("How do I stop a single pod from using up all the resources in a namespace?", "paraphrase",
    [G("concepts/policy/limit-range.md", "a single object cannot monopolize all available resources within a namespace")]),
  Q("Which priority classes does Kubernetes ship with by default?", "natural",
    [G("concepts/scheduling-eviction/pod-priority-preemption.md", "Kubernetes already ships with two PriorityClasses")]),
  Q("What happens when a container goes over its memory limit?", "natural",
    [G("concepts/configuration/manage-resources-containers.md", "enforced by the kernel with out of memory (OOM) kills")]),
  Q("How do I make Kubernetes wait before probing an app that starts slowly?", "paraphrase",
    [G("concepts/workloads/pods/probes.md", "If you want to wait before executing a liveness probe"),
     G("tasks/configure-pod-container/configure-liveness-readiness-startup-probes.md", "Protect slow starting containers with startup probes")]),
  Q("By default, how many pods may be unavailable during a rolling update?", "exact",
    [G("concepts/workloads/controllers/deployment.md", "it ensures that at least 75% of the desired number of Pods are up (25% max unavailable)")]),
  Q("How do I open a shell inside a running container?", "natural",
    [G("tasks/debug/debug-application/get-shell-running-container.md", "This page shows how to use `kubectl exec` to get a shell")]),
  Q("What does .spec.ttlSecondsAfterFinished do on a Job?", "exact",
    [G("concepts/workloads/controllers/job.md", "by specifying the `.spec.ttlSecondsAfterFinished` field")]),
  Q("What does activeDeadlineSeconds apply to on a Job?", "exact",
    [G("concepts/workloads/controllers/job.md", "The `activeDeadlineSeconds` applies to the duration of the job")]),
  Q("What happens if startingDeadlineSeconds is not set on a CronJob?", "exact",
    [G("concepts/workloads/controllers/cron-jobs.md", "If you don't specify `startingDeadlineSeconds` for a CronJob")]),
  Q("What does .spec.revisionHistoryLimit control on a Deployment?", "exact",
    [G("concepts/workloads/controllers/deployment.md", "You can set `.spec.revisionHistoryLimit` field in a Deployment")]),
  Q("What does the status ImagePullBackOff mean?", "exact",
    [G("concepts/containers/images.md", "The status `ImagePullBackOff` means that a container could not start")]),
  Q("When do I need the --cri-socket argument with kubeadm?", "exact",
    [G("setup/production-environment/tools/kubeadm/create-cluster-kubeadm.md", "specify the `--cri-socket` argument to `kubeadm`")]),
  Q("What does .spec.progressDeadlineSeconds denote in a Deployment?", "exact",
    [G("concepts/workloads/controllers/deployment.md", "`.spec.progressDeadlineSeconds` denotes the")]),
];
