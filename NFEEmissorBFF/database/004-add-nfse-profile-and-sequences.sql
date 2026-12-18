ALTER TABLE clients ADD nfseSerie nvarchar(5) NULL;
ALTER TABLE clients ADD regimeSimplesNacional nvarchar(1) NULL;
ALTER TABLE clients ADD regimeEspecialTributacao nvarchar(1) NULL;

CREATE TABLE nfse_dps_sequences (
    clientId uniqueidentifier NOT NULL,
    ambiente nvarchar(20) NOT NULL,
    serie nvarchar(5) NOT NULL,
    nextNumber bigint NOT NULL,
    CONSTRAINT PK_nfse_dps_sequences PRIMARY KEY (clientId, ambiente, serie),
    CONSTRAINT CK_nfse_dps_sequences_nextNumber CHECK (nextNumber > 0),
    CONSTRAINT FK_nfse_dps_sequences_clients FOREIGN KEY (clientId) REFERENCES clients(id)
);
