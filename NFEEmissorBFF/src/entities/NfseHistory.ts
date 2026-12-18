import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

@Entity("nfse_history")
export class NfseHistory {
    @PrimaryGeneratedColumn("uuid")
    id!: string;

    @Column({ type: "nvarchar", length: 255 })
    userId!: string;

    @Column({ type: "nvarchar", length: 255 })
    clientId!: string;

    @Column({ type: "nvarchar", length: 20 })
    ambiente!: "homologacao" | "producao";

    @Column({ type: "nvarchar", length: 255, nullable: true })
    providerId!: string | null;

    @Column({ type: "nvarchar", length: 50 })
    status!: string;

    @Column({ type: "nvarchar", length: 10 })
    dataCompetencia!: string;

    @Column({ type: "nvarchar", length: 255, nullable: true })
    referencia!: string | null;

    @Column({ type: "nvarchar", length: "max" })
    requestJson!: string;

    @Column({ type: "nvarchar", length: "max", nullable: true })
    responseJson!: string | null;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;
}
