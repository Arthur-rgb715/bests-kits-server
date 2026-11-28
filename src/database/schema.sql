create database melhores_kits;
use melhores_kits;

create table usuario(
	id int not null auto_increment primary key,
    nome varchar(100) not null,
    email varchar(150) unique not null,
    senha varchar(255) not null,
    foto_perfil varchar(255) null,
    criado_em timestamp default current_timestamp
); 

create table categorias(
	id int not null auto_increment primary key,
    nome varchar(50) not null unique,
    icone varchar(50) null
);

create table roupas(
	id int not null auto_increment primary key,
    usuario_id int not null,
    categoria_id int not null,
    nome varchar(100) not null,
    tamanho varchar(10) null,
    marca varchar(50) null,
    descricao text null,
    imagem varchar(255) null,
    favorito boolean default false,
    veses_usadas int default 0,
    foreign key (usuario_id) references usuario(id) on delete cascade,
    foreign key (categoria_id) references categorias(id)
); 

create table looks(
	id int not null auto_increment primary key,
    usuario_id int not null,
    nome varchar(100) not null,
    descricao text null,
    criado_em timestamp default current_timestamp,
    foreign key (usuario_id) references usuario(id) on delete cascade
);

create table looks_roupas(
	look_id int not null,
    roupa_id int not null,
    primary key (look_id, roupa_id),
    foreign key (look_id) references looks(id),
    foreign key (roupa_id) references roupas(id)
); 