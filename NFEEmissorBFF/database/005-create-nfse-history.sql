CREATE TABLE nfse_history (
    id uniqueidentifier NOT NULL PRIMARY KEY,
    userId nvarchar(255) NOT NULL,
    clientId uniqueidentifier NOT NULL,
    ambiente nvarchar(20) NOT NULL,
    providerId nvarchar(255) NULL,
    status nvarchar(50) NOT NULL,
    dataCompetencia nvarchar(10) NOT NULL,
    referencia nvarchar(255) NULL,
    requestJson nvarchar(max) NOT NULL,
    responseJson nvarchar(max) NULL,
    createdAt datetime2 NOT NULL CONSTRAINT DF_nfse_history_createdAt DEFAULT SYSUTCDATETIME(),
    updatedAt datetime2 NOT NULL CONSTRAINT DF_nfse_history_updatedAt DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_nfse_history_clients FOREIGN KEY (clientId) REFERENCES clients(id) ON DELETE CASCADE
);

CREATE INDEX IX_nfse_history_userId_clientId_createdAt
    ON nfse_history (userId, clientId, createdAt DESC);
CREATE INDEX IX_nfse_history_userId_providerId
    ON nfse_history (userId, providerId);
