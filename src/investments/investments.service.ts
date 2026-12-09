import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InvestmentProject, ProjectStatus } from './entities/investment-project.entity.js';
import { FarmerProfile } from '../users/entities/farmer-profile.entity.js';
import { CreateProjectDto } from './dto/create-project.dto.js';
import { CreateInvestmentDto } from './dto/create-investment.dto.js';
import { Investment, InvestmentStatus } from './entities/investment.entity.js';

@Injectable()
export class InvestmentsService {
  constructor(
    @InjectRepository(InvestmentProject)
    private projectRepo: Repository<InvestmentProject>,
    @InjectRepository(FarmerProfile)
    private farmerRepo: Repository<FarmerProfile>,
    @InjectRepository(Investment) // <-- Tambahkan ini
    private investmentRepo: Repository<Investment>, // <-- Dan ini
  ) {}

  // 1. Farmer membuat proyek investasi baru
  async createProject(userId: number, dto: CreateProjectDto) {
    const farmer = await this.farmerRepo.findOneBy({ userId });
    if (!farmer) {
      throw new NotFoundException('Profil peternak tidak ditemukan. Pastikan kamu sudah jadi Mitra.');
    }

    const project = this.projectRepo.create({
      ...dto,
      farmerId: farmer.id,
      status: ProjectStatus.FUNDING,
      collectedCapital: 0,
    });

    return this.projectRepo.save(project);
  }

  // 2. Melihat semua daftar proyek (untuk publik/investor)
  async findAllProjects() {
    return this.projectRepo.find({
      where: { status: ProjectStatus.FUNDING }, // Hanya tampilkan yang sedang cari modal
      relations: { farmer: true },
      order: { createdAt: 'DESC' },
    });
  }

  // 3. Melihat proyek milik Farmer sendiri
  async findMyProjects(userId: number) {
    const farmer = await this.farmerRepo.findOneBy({ userId });
    if (!farmer) throw new NotFoundException('Profil peternak tidak ditemukan');

    return this.projectRepo.find({
      where: { farmerId: farmer.id },
      order: { createdAt: 'DESC' },
    });
  }

  // 4. Melihat detail 1 proyek
  async findOneProject(id: number) {
    const project = await this.projectRepo.findOne({
      where: { id },
      relations: { farmer: true },
    });

    if (!project) throw new NotFoundException(`Proyek investasi #${id} tidak ditemukan`);
    return project;
  }

    // 5. Investor menyetor modal ke proyek
  async createInvestment(userId: number, dto: CreateInvestmentDto) {
    const project = await this.projectRepo.findOneBy({ id: dto.projectId });
    
    if (!project) throw new NotFoundException('Proyek investasi tidak ditemukan');
    if (project.status !== ProjectStatus.FUNDING) {
      throw new BadRequestException('Proyek ini sudah tidak menerima investasi');
    }

    const remainingTarget = Number(project.targetCapital) - Number(project.collectedCapital);
    if (dto.amount > remainingTarget) {
      throw new BadRequestException(`Nominal melebihi sisa target. Sisa: ${remainingTarget}`);
    }

    // 1. Simpan data investasi
    const investment = this.investmentRepo.create({
      projectId: project.id,
      investorId: userId,
      amount: dto.amount,
      status: InvestmentStatus.ACTIVE, // Anggap langsung aktif untuk sekarang
    });
    const savedInvestment = await this.investmentRepo.save(investment);

    // 2. Update collectedCapital di proyek
    const newCollected = Number(project.collectedCapital) + Number(dto.amount);
    project.collectedCapital = newCollected;

    // 3. Jika target tercapai, ubah status proyek jadi ACTIVE
    if (newCollected >= Number(project.targetCapital)) {
      project.status = ProjectStatus.ACTIVE;
    }

    await this.projectRepo.save(project);

    return savedInvestment;
  }
}