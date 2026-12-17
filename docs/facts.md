# Facts the game states, and where each was checked

All checked on 2026-12-16 for v0.3 (the 10-chapter tower defense). The Kubernetes pages were read from their source in the kubernetes/website repository (the same text as kubernetes.io); the OpenShift Container Platform 5.0 pages were read on docs.redhat.com.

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
| Pods are the smallest deployable units of computing you can create and manage in Kubernetes; you rarely create individual pods directly, a workload resource creates them | [Pods](https://kubernetes.io/docs/concepts/workloads/pods/) |
| Kubernetes runs your workload by placing containers into pods to run on nodes; a node may be a virtual or physical machine | [Nodes](https://kubernetes.io/docs/concepts/architecture/nodes/) |
| A pod that has been accepted but whose containers aren't set up yet is `Pending`, which includes time spent waiting to be scheduled | [Pod lifecycle: pod phase](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/) |
| A Job runs pods until a specified number of them complete successfully; then the Job is complete | [Jobs](https://kubernetes.io/docs/concepts/workloads/controllers/job/) |
| A CronJob creates Jobs on a repeating schedule | [CronJob](https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/) |
| A DaemonSet ensures that all (or some) nodes run a copy of a pod; as nodes are added, pods are added to them. Typical uses are a log collector or a monitoring agent on every node | [DaemonSet](https://kubernetes.io/docs/concepts/workloads/controllers/daemonset/) |
| A StatefulSet keeps a sticky identity for each pod: a stable name with an ordinal from 0 to N−1, and stable storage. By default pods are created in order, each one waiting until the one before is Running and Ready. Its PersistentVolumes are not deleted with the pod, and a rescheduled pod mounts the same claims again. If you don't need stable identity, a Deployment's stateless replicas fit better | [StatefulSets](https://kubernetes.io/docs/concepts/workloads/controllers/statefulset/) |
| A HorizontalPodAutoscaler updates a workload's replicas to match demand: desired = ceil(current × current metric ÷ target). Scale-up has no stabilization window by default; scale-down waits 5 minutes by default | [Horizontal Pod Autoscaling](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/), [Understanding horizontal pod autoscalers (OpenShift 5.0)](https://docs.redhat.com/en/documentation/openshift_container_platform/5.0/optimize-nodes_pods_autoscaling_about) |

## How the simulation follows the docs

- The Deployment controller scales the old pods down by at most "all pods − (replicas − maxUnavailable) − new pods not yet available", unhealthy pods first, and creates new ones up to replicas + maxSurge. That is why a bad image leaves most old pods serving.
- Setting the image back to an earlier version matches the old pod template again, so its existing pods count as up to date at once: the same thing a real Deployment does when you roll back to a ReplicaSet it still has.
- Changing replicas only scales; changing the model (image), memory limit or readiness check changes the pod template and starts a rolling update.
- Copies the plan asks for that don't fit on any machine wait as Pending until there is room.
- The vault controller creates vaults in order (vault-0, vault-1, …), each waiting until the one before is up, and a replaced vault gets its stored gold back.
- The beacon controller puts one beacon on every machine, including machines you add later.
- The autoscaler uses the HPA formula with visitors on the road per tower as the metric, scales up at once and scales down only after a calm window.

## Simplifications

- **Plain words first.** Each wave explains one idea in plain words (*copy* for a pod, *machine* for a node, *plan* for the Deployment, *robot* for its controllers, *model* for the image version). The wave's win card then gives the Kubernetes word, and the plan board shows it from then on.
- **Chapter 1 starts with no controller at all.** You build and rebuild towers by hand until the plan arrives. That is a made-up "no automation" world to show what controllers do for you, not a real cluster mode.
- **Towers defend a road.** Each ready tower serves visitors within its range. Real traffic is spread across ready endpoints by a Service. Tower damage by model version, visitor types, prices, hit points and every balance number are game mechanics, not facts.
- **Time is compressed.** Pods on a lost machine are evicted after 4 seconds (real default: 5 minutes). The crash back-off starts at 2 seconds and stops growing at 16 (real: 10 seconds, capped at 5 minutes). The autoscaler's calm window is 6 seconds (real default: 5 minutes). A CronJob bell starts a job every 8 seconds; a real schedule uses cron syntax.
- **Placement is simple.** The robot puts a new copy on the working machine with the fewest towers. How the scheduler really chooses (requests, taints, affinity) is the Scheduler game's job.
- **Memory is one number per visitor type.** Heavy orders need 256 and the boss 512; a tower whose limit is lower runs out of memory.
- **Models 7, 8 and 9 don't exist** in the game's registry, so pulling them fails. The real reason a pull fails can also be a private registry or a typo.
- **Vault gold stands in for persistent storage.** Real StatefulSets keep data in PersistentVolumes; the game shows it as gold that a replacement vault gets back.
- **Machines come back** a few seconds after they go down, empty. The game doesn't model how a real node is repaired or replaced.
- **Upgrades, stars, gold and power-ups are game rewards**, not Kubernetes features.
- The shop, the visitors, the robot and the teammates are made up.
