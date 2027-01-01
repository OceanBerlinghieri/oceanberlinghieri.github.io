---
layout: post
permalink: /blog/:categories/:title
title: Gestión de secretos en Databricks y Key Vault con Terraform
cover: /assets/images/posts/gestión-de-secretos-en-databricks-y-key-vault-con-terraform.png
excerpt: Una migración de plataforma como oportunidad para sustituir
  configuraciones manuales por infraestructura reproducible y separar los
  secretos y permisos según el contexto de ejecución.
date: 2027-01-01T18:27:03.793Z
categories: engineering
tags:
  - terraform
  - azure
  - databricks
  - seguridad
---
![Portada](/assets/images/posts/gestión-de-secretos-en-databricks-y-key-vault-con-terraform.png "Gestión de secretos en Databricks y Key Vault con Terraform")

# Contexto

La migración a Databricks Premium en uno de los proyectos en los que trabajo planteó la necesidad de revisar cómo se gestionaban la infraestructura y los accesos. Hasta entonces, buena parte de la configuración se realizaba manualmente.

El reto iba más allá de automatizar el aprovisionamiento. Era necesario diferenciar las necesidades de tres colectivos: el equipo de desarrollo, los procesos automatizados y los usuarios externos al equipo. No todos requieren acceso a los mismos recursos ni a los mismos secretos. También había que evitar que los notebooks y clusters creados para la ejecución de ETL fueran un almacén de secretos en texto plano.

# Decisión

Se optó por utilizar Terraform para gestionar la infraestructura y los permisos. Así, en lugar de crear y configurar los recursos manualmente, se pasó a definir su estado esperado de forma declarativa y a mantener los cambios bajo control de versiones.

En Azure se separaron los Key Vault según su contexto de uso: desarrollo interno, procesos automatizados y usuarios externos al equipo. Cada Key Vault tiene su correspondiente secret scope en el workspace de Databricks. Los notebooks y jobs referencian los secretos mediante el scope previsto para su contexto de ejecución, sin incluir su valor directamente en el código.

El acceso de los usuarios se gestiona en Databricks mediante permisos por usuario o grupo sobre el clúster correspondiente. Cada clúster se utiliza con el secret scope de su contexto, de modo que el cómputo y los secretos de desarrollo interno y de usuarios externos quedan separados en el diseño.

Además de la gestión de secretos, Terraform crea los jobs de Databricks que ejecutan las ETL automatizadas. ADF los ejecuta mediante su identidad, en lugar de crear una configuración de cómputo independiente para cada ejecución. Esto facilita el seguimiento de cada ejecución y simplifica la configuración.

## Arquitectura resultante

El siguiente diagrama representa la separación lógica por contexto de ejecución. Las flechas hacia cada scope muestran qué secretos se consultan desde cada clúster o job en este diseño.

```mermaid
flowchart LR
    subgraph DB[Azure Databricks]
        DEV[Equipo interno] -->|Permiso de cómputo| C1[Clúster interno]
        ADF[Identidad de ADF] -->|Permiso de ejecución| C2[Job de Databricks]
        EXT[Usuarios externos] -->|Permiso de cómputo| C3[Clúster externo]
        C1 -->|Consulta autorizada| S1[Secret scope interno]
        C2 -->|Consulta autorizada| S2[Secret scope de automatización]
        C3 -->|Consulta autorizada| S3[Secret scope externo]
    end
    subgraph AZ[Azure]
        K1[Key Vault interno]
        K2[Key Vault de automatización]
        K3[Key Vault externo]
    end
    S1 --> K1
    S2 --> K2
    S3 --> K3
    TF[Terraform] -.->|Configura jobs, permisos y scopes| DB
    TF -.->|Gestiona recursos| AZ
```

# Consecuencias

* Las credenciales dejan de aparecer en claro en los notebooks; el código las referencia cuando las necesita.
* Las altas y bajas de usuarios en Databricks pueden gestionarse mediante pertenencia a grupos, reduciendo la configuración individual.
* Infraestructura y permisos quedan descritos de manera reproducible y se pueden revisar como cambios de código.
* La ejecución de ETL definidas mediante jobs mejora la trazabilidad, la reproducibilidad, la configuración y la monitorización.
* Hay más recursos y configuraciones que mantener, aunque el proceso habitual de asignación de accesos permanece relativamente sencillo.

# Reflexión

Para mí, lo más importante de esta arquitectura es que permite controlar dos cosas por separado: quién puede usar cada clúster y qué secretos puede consultar. El permiso de lectura de un scope da acceso a todos los secretos del Key Vault asociado. Por eso se usa un almacén distinto para desarrollo, automatización y usuarios externos: así, cada contexto tiene acceso solo a las credenciales que necesita.

# Referencias

* [Microsoft Learn: workspace secret scopes y Azure Key Vault](https://learn.microsoft.com/en-us/azure/databricks/security/secrets/workspace-secret-scopes)
* [Microsoft Learn: listas de control de acceso de Azure Databricks](https://learn.microsoft.com/azure/databricks/security/auth/access-control/)
* [Microsoft Learn: permisos sobre recursos de cómputo](https://learn.microsoft.com/en-us/azure/databricks/security/auth-authz/access-control/cluster-acl)
* [Microsoft Learn: identidades y permisos de ejecución de jobs](https://learn.microsoft.com/en-us/azure/databricks/jobs/privileges)