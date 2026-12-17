# Facts the game states, and where each was checked

All checked on 2026-12-16. The Kubernetes pages were read from their source in the kubernetes/website repository (the same text as kubernetes.io); the OpenShift Container Platform 5.0 pages were read on docs.redhat.com.

| In the game | Source |
| --- | --- |
| A Deployment describes the desired state of an app as a pod template and creates replica sets that manage the pods | [Deployments (OpenShift 5.0)](https://docs.redhat.com/en/documentation/openshift_container_platform/5.0/develop-deployments_kube_deployments), [Deployments (Kubernetes)](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) |
| Controllers are control loops: each one moves the current state of the cluster toward the desired state. An object's `spec` is its desired state and its `status` the current state | [Controllers](https://kubernetes.io/docs/concepts/architecture/controller/), [Objects in Kubernetes](https://kubernetes.io/docs/concepts/overview/working-with-objects/) |
| A ReplicaSet replaces pods that are deleted or terminated for any reason, including node failure, so you never recreate a Deployment's pod by hand | [ReplicaSet](https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/), [Replica sets (OpenShift 5.0)](https://docs.redhat.com/en/documentation/openshift_container_platform/5.0/develop-deployments_replicasets) |
| Scaling means changing replicas in the plan (`oc scale … --replicas=3`); it does not start a rollout | [Scaling manually (OpenShift 5.0)](https://docs.redhat.com/en/documentation/openshift_container_platform/5.0/develop-deployments_scaling_manually), [Deployments (Kubernetes)](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) ("Other updates, such as scaling the Deployment, do not trigger a rollout") |
| When a node stops responding its pods stay bound to it for 5 minutes by default (an automatic toleration for `not-ready` and `unreachable` with `tolerationSeconds=300`), then they are evicted and replaced | [Taints and tolerations: taint-based evictions](https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/) |
| A rollout starts only when the pod template changes (for example the image); a rolling update scales the new ReplicaSet up and the old one down gradually | [Deployments (Kubernetes)](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/), [Rolling strategy (OpenShift 5.0)](https://docs.redhat.com/en/documentation/openshift_container_platform/5.0/develop-deployments_rolling_strategy) |
| `maxUnavailable` and `maxSurge` both default to 25% (unavailable rounds down, surge rounds up); with a bad image (`ImagePullBackOff`) the controller stops the rollout on its own, so most old pods keep serving | [Deployments (Kubernetes)](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) |
| Rolling back means restoring an earlier pod template; `kubectl rollout undo` does it | [Deployments (Kubernetes): rolling back](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) |
| Memory limits are enforced by the kernel with OOM kills; a container over its memory limit is terminated and shows `OOMKilled` | [Resource management for pods and containers](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/), [Assign memory resources](https://kubernetes.io/docs/tasks/configure-pod-container/assign-memory-resource/) |
| A crashing container is restarted with an exponential back-off (10 s, 20 s, 40 s…, capped at 5 minutes), shown as `CrashLoopBackOff` | [Pod lifecycle](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/) |
| Without a readiness probe a pod gets traffic as soon as it starts; with one, only after the probe passes. A failing readiness probe removes the pod from the Service's endpoints | [Liveness, readiness and startup probes](https://kubernetes.io/docs/concepts/configuration/liveness-readiness-startup-probes/), [Ingress Controller probes (OpenShift 5.0)](https://docs.redhat.com/en/documentation/openshift_container_platform/5.0/optimize-ingress_liveness_readiness_startup_probes) |
| `READY`, `UP-TO-DATE` and `AVAILABLE` are the columns `kubectl get deployments` prints | [Deployments (Kubernetes)](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) |
| A Deployment's pods are named after their ReplicaSet (`[DEPLOYMENT-NAME]-[HASH]`, the hash being the `pod-template-hash`) plus a short suffix | [Deployments (Kubernetes): pod-template-hash label](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) |

## How the simulation follows the docs

- The Deployment controller scales the old pods down by at most "all pods − (replicas − maxUnavailable) − new pods not yet available", unhealthy pods first, and creates new ones up to replicas + maxSurge. That is why a bad image leaves most old pods serving.
- Setting the image back to an earlier version matches the old pod template again, so its existing pods count as up to date at once: the same thing a real Deployment does when you roll back to a ReplicaSet it still has.

## Simplifications

- **Plain words first.** Until a level teaches the real word, the game says *copy* for a pod, *machine* for a node, *plan* for the Deployment, *robot* for the Deployment and ReplicaSet controllers working together, and plain statuses ("out of memory", "can't download version"). Each level's end card then gives the Kubernetes word, and labels show it from then on.
- **Level 1 has no controller at all.** Nothing replaces a stopped copy until you start one; this is a made-up "no automation" world to show what controllers do for you, not a real cluster mode.
- **Shoppers come in lanes.** Each ready copy serves one lane of shoppers. Real traffic is spread across ready endpoints by the Service.
- **Time is compressed.** Pods on a lost node are evicted after 4 seconds (real default: 5 minutes). The crash back-off starts at 2 seconds and stops growing at 16 (real: 10 seconds, capped at 5 minutes). Starting a container takes 1 second.
- **One Deployment, one Service, three nodes of four pods each.** The game places pods itself, on the node with the fewest pods; how the scheduler really chooses (requests, taints, affinity) is the Scheduler game's job.
- **Traffic and memory are simple numbers.** Each ready pod serves one unit of traffic; a pod still loading its catalog serves none of the requests sent to it. Memory need is the same for every pod.
- **The image `shop:1.5.1` and `shop:16` don't exist in the game's registry**, so pulling them fails. The real reason a pull fails can also be a private registry or a typo in the registry name.
- **Nodes come back** a few seconds after they go down, so the next level starts with three nodes. The game doesn't model how a real node is repaired or replaced.
- **No autoscaler yet.** The horizontal pod autoscaler is a planned later wave ([Understanding horizontal pod autoscalers (OpenShift 5.0)](https://docs.redhat.com/en/documentation/openshift_container_platform/5.0/optimize-nodes_pods_autoscaling_about) and [Kubernetes HPA](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/) were checked for it).
- The shop, its versions and the teammates are made up.
